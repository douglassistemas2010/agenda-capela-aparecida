import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Banknote, Check, ChevronLeft, ChevronRight, CloudOff, Landmark, Lock, LockOpen, MoreHorizontal,
  Plus, Printer, Search, Square, SquareCheck, TriangleAlert, X,
} from "lucide-react";
import { dateKey } from "./domain";
import { monthLabel } from "./whatsapp";
import { insertOrQueue, flush, queued, rejected, clearRejected } from "./offline-queue";
import { DateInput, Disclosure, MoneyInput } from "./ui";
import { moneyNumber } from "./masks";
import { giverOf, launchDate, monthRows, parseValue, shiftMonth, summary, weekendOf, weekends } from "./tithe-month";

// Financeiro em uma tela só (Adm e Pastoral; web e app): saldo do mês, 60/40,
// fins de semana, lista de lançamento e fechamento. Confirmar Pix e reabrir: só Adm.
const money = (n) => Number(n || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const br = (d) => d.split("-").reverse().join("/");
const plain = (t) => String(t || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
// Origem do dízimo (06/12/2026, pedido do Douglas): no banco continua "Dinheiro" / "Pix".
// Balcão dízimo = entregue pessoalmente na capela; Pix bancário = conferido no extrato do banco.
export const SOURCE = {
  Dinheiro: { label: "Balcão dízimo", short: "Balcão", I: Banknote },
  Pix: { label: "Pix bancário", short: "Pix", I: Landmark },
};
const FILTERS = [["Todos", "Todos"], ["Falta", "Falta"], ["Lançados", "Lançados"], ["Balcão", "Balcão"], ["Pix", "Pix bancário"]];
const esc = (t) => String(t ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

export default function TitheMonth({
  db, session, people, payments, closings, items, percent, admin, canConfirm,
  initialMonth, guard, notify, reload, onPerson, onProof, onReports, onSettings,
}) {
  const today = dateKey(new Date());
  const current = today.slice(0, 7);
  const startMonth = initialMonth && initialMonth < current ? initialMonth : current;
  const startWeek = startMonth === current ? weekendOf(weekends(current), today) : weekends(startMonth).at(-1);
  const [comp, setComp] = useState(startMonth);
  const weeks = useMemo(() => weekends(comp), [comp]);
  const [weekKey, setWeekKey] = useState(startWeek.key);
  const week = weeks.find((w) => w.key === weekKey) || weeks[0];
  const [date, setDate] = useState(() => launchDate(startWeek, today));
  const [pix, setPix] = useState({}); // dizimistas com "Pix bancário" marcado na linha
  const [filter, setFilter] = useState("Todos");
  const [query, setQuery] = useState("");
  const [values, setValues] = useState({});
  const [more, setMore] = useState(null); // dizimista que já devolveu e vai lançar outro valor
  const [saving, setSaving] = useState(null);
  const [local, setLocal] = useState([]); // lançados agora (inclui os guardados sem internet)
  const [gone, setGone] = useState([]);
  const [queue, setQueue] = useState(queued().length);
  const [refused, setRefused] = useState(rejected());
  const [modal, setModal] = useState(null);
  const [menu, setMenu] = useState(false);
  const [collect, setCollect] = useState({ value: "", note: "", date: today });
  const [busy, setBusy] = useState(false);
  const searchRef = useRef(null);
  const inputs = useRef({});

  const all = useMemo(() => {
    const ids = new Set(payments.map((p) => p.id));
    return [...local.filter((p) => !ids.has(p.id)), ...payments].filter((p) => !gone.includes(p.id));
  }, [payments, local, gone]);
  // Ofertas e contribuições não entram na divisão: ficam 100% na capela.
  const extras = summary(all.filter((p) => p.kind !== "Dízimo" && p.paid_on.slice(0, 7) === comp), people).total;
  const closing = closings.find((c) => c.competence === comp);
  const rows = useMemo(() => monthRows(all, closings, items, comp), [all, closings, items, comp]);
  const pct = closing ? Number(closing.parish_percent) : percent;
  const live = useMemo(() => summary(rows, people, pct), [rows, people, pct]);
  const total = closing
    ? { total: closing.total, cash: closing.cash, pix: closing.pix, parish: closing.parish_amount, chapel: closing.chapel_amount, givers: closing.givers }
    : live;
  const weekRows = rows.filter((p) => p.paid_on >= week.from && p.paid_on <= week.to);
  const weekSum = summary(weekRows, people, pct);
  const late = rows.filter((p) => p.paid_on.slice(0, 7) !== comp && p.status === "Confirmado");
  // Tudo que espera conferência (também ofertas e meses anteriores), para nada ficar esquecido.
  const waiting = all.filter((p) => p.status === "Pendente" && !p._queued);
  const waitingMonth = rows.filter((p) => p.status === "Pendente");
  const active = people.filter((p) => p.active !== false);
  const byId = useMemo(() => Object.fromEntries(people.map((p) => [p.id, p])), [people]);

  const given = useMemo(() => {
    const m = {};
    rows.forEach((p) => (m[giverOf(p, people)] ||= []).push(p));
    return m;
  }, [rows, people]);
  const q = plain(query.trim());
  const match = (p) => {
    const g = given[p.id];
    if (filter === "Todos") return true;
    if (filter === "Falta") return !g;
    if (filter === "Lançados") return !!g;
    return !!g?.some((x) => x.method === (filter === "Balcão" ? "Dinheiro" : "Pix"));
  };
  const list = people
    .filter((p) => p.active !== false || given[p.id])
    .filter((p) => (closing ? given[p.id] && match(p) : match(p)) || (q && !closing))
    .filter((p) => !q || (/^\d+$/.test(q) ? String(p.external_code || "").startsWith(q) : plain(p.name).includes(q)))
    .sort((a, b) =>
      (q ? Number(String(b.external_code) === q) - Number(String(a.external_code) === q) : 0) ||
      a.name.localeCompare(b.name, "pt-BR"));
  const loose = Object.keys(given).filter((id) => !byId[id]).flatMap((id) => given[id]);

  async function sync() {
    if (!db || !queued().length) return;
    const r = await flush(db);
    setQueue(r.left);
    setRefused(rejected());
    if (r.sent) {
      // O que foi recusado deixa de contar; o que foi enviado vem do banco.
      const keep = new Set(queued().map((x) => x.id));
      await reload();
      setLocal((l) => l.filter((x) => !x._queued || keep.has(x.id)));
      notify(`${r.sent} lançamento(s) guardado(s) sem internet foram enviados.`);
    } else if (r.refused) {
      const keep = new Set(queued().map((x) => x.id));
      setLocal((l) => l.filter((x) => !x._queued || keep.has(x.id)));
    }
  }
  useEffect(() => {
    const kept = queued();
    if (kept.length) setLocal((l) => [...kept.filter((r) => !l.some((x) => x.id === r.id)).map((r) => ({ ...r, _queued: true })), ...l]);
    sync();
    window.addEventListener("online", sync);
    return () => window.removeEventListener("online", sync);
  }, []);

  function pickWeek(w) {
    const d = launchDate(w, today);
    setWeekKey(w.key);
    if (d) setDate(d);
  }
  function go(n) {
    const next = shiftMonth(comp, n);
    if (next > current) return;
    const ws = weekends(next);
    const w = next === current ? weekendOf(ws, today) : ws[ws.length - 1];
    setComp(next);
    setWeekKey(w.key);
    setDate(launchDate(w, today));
    setValues({});
    setMore(null);
  }

  async function launch(person) {
    const amount = Math.round(parseValue(values[person.id] || "") * 100) / 100;
    if (!(amount > 0)) return notify("Digite o valor.");
    if (saving || !guard({ offline: true })) return;
    if (!date || date > today) return notify("A data não pode ser futura.");
    setSaving(person.id);
    // Balcão e Pix conferido no extrato entram confirmados (equipe; migração 026).
    const method = pix[person.id] ? "Pix" : "Dinheiro";
    const row = {
      id: crypto.randomUUID(), kind: "Dízimo", amount, paid_on: date, competence: date.slice(0, 7),
      parishioner_id: person.id, user_id: session.user.id, method, status: "Confirmado",
    };
    const r = await insertOrQueue(db, row);
    setSaving(null);
    if (r !== "ok" && r !== "fila") return notify(r);
    setLocal((l) => [{ ...row, _queued: r === "fila" }, ...l]);
    setQueue(queued().length);
    setValues((v) => ({ ...v, [person.id]: "" }));
    setPix((x) => ({ ...x, [person.id]: false }));
    setMore(null);
    setQuery("");
    searchRef.current?.focus({ preventScroll: true });
    notify(`${person.name.split(" ")[0]}: ${money(amount)} · ${SOURCE[method].label}${r === "fila" ? " guardado no aparelho até a internet voltar." : " lançado."}`);
    if (r === "ok") reload();
  }

  // Coleta da celebração, sem dizimista: entra como Oferta em dinheiro (100% da capela).
  async function saveCollect() {
    const amount = moneyNumber(collect.value);
    if (!(amount > 0)) return notify("Digite o valor da coleta.");
    if (busy || !guard({ offline: true })) return;
    setBusy(true);
    const row = {
      id: crypto.randomUUID(), kind: "Oferta", amount, paid_on: collect.date, competence: collect.date.slice(0, 7), parishioner_id: null,
      user_id: session.user.id, method: "Dinheiro", status: "Confirmado", note: collect.note.trim().slice(0, 120) || "Coleta da celebração",
    };
    const r = await insertOrQueue(db, row);
    setBusy(false);
    if (r !== "ok" && r !== "fila") return notify(r);
    setLocal((l) => [{ ...row, _queued: r === "fila" }, ...l]);
    setQueue(queued().length);
    setCollect((c) => ({ ...c, value: "" }));
    notify(`Coleta de ${money(amount)} ${r === "fila" ? "guardada no aparelho até a internet voltar." : "lançada."}`);
    if (r === "ok") reload();
  }
  const collections = all.filter((p) => p.kind === "Oferta" && !p.parishioner_id && p.note && p.paid_on.slice(0, 7) === comp)
    .sort((a, b) => b.paid_on.localeCompare(a.paid_on));

  const canRemove = (p) =>
    !closing && !p.proof_path && !p._queued && (admin || (p.user_id === session?.user?.id && p.parishioner_id));
  async function remove(p) {
    if (!guard()) return;
    setBusy(true);
    const { data, error } = await db.from("contributions").delete().eq("id", p.id).select("id");
    setBusy(false);
    setModal(null);
    if (error) return notify(error.message);
    if (!data?.length) return notify("Este lançamento só pode ser excluído por quem lançou ou pelo Administrador.");
    setGone((g) => [...g, p.id]);
    notify("Lançamento excluído. A exclusão ficou registrada no histórico.");
    reload();
  }
  async function confirm(p) {
    if (!guard()) return;
    const { error } = await db.from("contributions").update({ status: "Confirmado" }).eq("id", p.id);
    if (error) return notify(error.message);
    notify("Recebimento confirmado.");
    reload();
  }
  async function closeMonth() {
    if (!guard()) return;
    setBusy(true);
    const { error } = await db.rpc("close_month", { p_competence: comp, p_total: live.total });
    await reload();
    setBusy(false);
    if (error) return notify(error.message);
    setModal(null);
    notify(`${monthLabel(comp)} fechado.`);
  }
  async function reopen() {
    if (!guard()) return;
    setBusy(true);
    const { error } = await db.rpc("reopen_month", { p_competence: comp });
    await reload();
    setBusy(false);
    setModal(null);
    notify(error ? error.message : `${monthLabel(comp)} reaberto.`);
  }

  function print() {
    const w = window.open("", "_blank");
    if (!w) return notify("Permita abrir janelas para imprimir.");
    const ok = rows.filter((p) => p.status === "Confirmado");
    const per = Object.values(ok.reduce((m, p) => {
      const id = giverOf(p, people);
      const r = (m[id] ||= { p: byId[id], cash: 0, pix: 0 });
      r[p.method === "Dinheiro" ? "cash" : "pix"] += Math.round(Number(p.amount) * 100);
      return m;
    }, {})).sort((a, b) => (a.p?.name || "~").localeCompare(b.p?.name || "~", "pt-BR"));
    w.document.write(`<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>Dízimo ${esc(monthLabel(comp))}</title>
<style>body{font-family:Arial,sans-serif;color:#152038;max-width:780px;margin:28px auto;padding:0 20px}h1{font-size:19px;margin:0}
p{color:#5b6478;margin:4px 0 16px}table{width:100%;border-collapse:collapse;font-size:13px}th,td{padding:6px;border-bottom:1px solid #e6eaf2;text-align:left}
.v{text-align:right}.s{margin-bottom:22px;font-size:15px}.s b{font-size:17px}.sign{display:flex;gap:40px;margin-top:64px}.sign div{flex:1;border-top:1px solid #152038;text-align:center;padding-top:6px;font-size:12px}
button{margin:20px 0;padding:12px 20px}tr{break-inside:avoid}@media print{button{display:none}}</style></head><body>
<h1>Capela Nossa Senhora Aparecida · Bairro União</h1>
<p>Fechamento do dízimo · ${esc(monthLabel(comp))} · ${closing ? `fechado em ${new Date(closing.closed_at).toLocaleDateString("pt-BR")} por ${esc(closing.closer_name)}` : "PRÉVIA, mês ainda aberto"}</p>
<table class="s"><tr><td>Total do mês</td><td class="v"><b>${money(total.total)}</b></td></tr>
<tr><td>Balcão dízimo</td><td class="v">${money(total.cash)}</td></tr><tr><td>Pix bancário</td><td class="v">${money(total.pix)}</td></tr>
<tr><td>Matriz (${pct}%)</td><td class="v"><b>${money(total.parish)}</b></td></tr><tr><td>Capela (${100 - pct}%)</td><td class="v"><b>${money(total.chapel)}</b></td></tr>
<tr><td>Dizimistas que devolveram</td><td class="v">${total.givers}</td></tr></table>
<table><thead><tr><th>Nº</th><th>Dizimista</th><th class="v">Balcão dízimo</th><th class="v">Pix bancário</th><th class="v">Total</th></tr></thead><tbody>
${per.map((r) => `<tr><td>${esc(r.p?.external_code)}</td><td>${esc(r.p?.name || "Sem cadastro vinculado")}</td><td class="v">${r.cash ? money(r.cash / 100) : ""}</td><td class="v">${r.pix ? money(r.pix / 100) : ""}</td><td class="v">${money((r.cash + r.pix) / 100)}</td></tr>`).join("")}
</tbody></table><div class="sign"><div>Capela</div><div>Secretaria paroquial</div></div>
<button onclick="print()">Imprimir ou salvar em PDF</button></body></html>`);
    w.document.close();
  }

  const chip = (p) => {
    const src = SOURCE[p.method] || SOURCE.Pix;
    return (
      <button
        key={p.id}
        className={"tm-chip " + (p.method === "Dinheiro" ? "balcao" : "pix") + (p.status === "Pendente" ? " wait" : "")}
        disabled={!canRemove(p)}
        onClick={() => setModal({ type: "remove", p })}
        data-tip={`${br(p.paid_on)} · ${src.label}${p.status === "Pendente" ? " · a conferir" : ""}${canRemove(p) ? " · toque para excluir" : ""}`}
      >
        {p._queued ? <CloudOff size={14} /> : <src.I size={14} />}
        {money(p.amount)}
        <small>{src.label}</small>
      </button>
    );
  };
  const nameOf = (p) => byId[giverOf(p, people)]?.name || p.note || "Sem cadastro vinculado";

  return (
    <div className="tm">
      <div className="tm-head">
        <div className="month-switch">
          <button className="icon-btn" onClick={() => go(-1)} aria-label="Mês anterior"><ChevronLeft size={20} /></button>
          <b>{monthLabel(comp)}</b>
          <button className="icon-btn" onClick={() => go(1)} disabled={comp >= current} aria-label="Próximo mês"><ChevronRight size={20} /></button>
        </div>
        <div className="tm-actions">
          {closing ? (
            <button className="primary" onClick={print}><Printer size={17} /> Imprimir</button>
          ) : (
            <button className="primary" disabled={!(live.total > 0)} onClick={() => setModal({ type: "close" })}><Lock size={17} /> Fechar mês</button>
          )}
          <div className="tm-menu">
            <button className="icon-btn" aria-label="Mais opções" aria-expanded={menu} onClick={() => setMenu(!menu)}><MoreHorizontal size={20} /></button>
            {menu && (
              <div className="tm-pop" onClick={() => setMenu(false)}>
                <button onClick={() => { setCollect({ value: "", note: "Coleta da celebração", date: date || today }); setModal({ type: "collect" }); }}>Coleta sem nome</button>
                {!closing && <button onClick={print}>Imprimir prévia</button>}
                <button onClick={onReports}>Relatórios e alterações</button>
                {admin && <button onClick={onSettings}>Pix e WhatsApp</button>}
                {admin && closing && <button onClick={() => setModal({ type: "reopen" })}>Reabrir mês</button>}
              </div>
            )}
          </div>
        </div>
      </div>

      <section className="tm-kpis" aria-label="Resumo do mês">
        <div className="tm-main">
          <small>{closing ? <><Lock size={13} /> Mês fechado em {new Date(closing.closed_at).toLocaleDateString("pt-BR")}</> : "Saldo do mês"}</small>
          <b>{money(total.total)}</b>
          {extras > 0 && <p className="tm-extra">+ {money(extras)} em ofertas e contribuições, 100% da capela</p>}
          <div className="tm-split" aria-hidden="true"><i style={{ width: pct + "%" }} /></div>
          <div className="tm-shares">
            <span><small>Matriz {pct}%</small><b>{money(total.parish)}</b></span>
            <span><small>Capela {100 - pct}%{extras > 0 ? " + ofertas" : ""}</small><b>{money(Number(total.chapel) + extras)}</b></span>
          </div>
        </div>
        <div className="tm-kpi"><small>Devolveram</small><b>{total.givers}</b><span>de {active.length} dizimistas</span></div>
        <div className="tm-kpi"><small><Banknote size={15} /> Balcão dízimo</small><b>{money(total.cash)}</b></div>
        <div className="tm-kpi"><small><Landmark size={15} /> Pix bancário</small><b>{money(total.pix)}</b></div>
      </section>

      <nav className="tm-weeks" aria-label="Fins de semana">
        {weeks.map((w) => {
          const s = summary(rows.filter((p) => p.paid_on >= w.from && p.paid_on <= w.to), people, pct);
          return (
            <button key={w.key} className={w.key === week.key ? "selected" : ""} disabled={!launchDate(w, today)} onClick={() => pickWeek(w)}>
              <small>{w.label}</small><b>{money(s.total).replace(/^R\$\s*/, "")}</b>
            </button>
          );
        })}
      </nav>
      <p className="tm-week-line">
        Fim de semana {week.label}: <b>{money(weekSum.total)}</b> · {weekSum.givers} dizimista{weekSum.givers === 1 ? "" : "s"} · balcão {money(weekSum.cash)} · Pix bancário {money(weekSum.pix)}
        {late.length > 0 && <> · inclui no mês {money(summary(late, people).total)} de mês já fechado</>}
      </p>

      {queue > 0 && (
        <button className="cm-offline" onClick={sync}><CloudOff size={18} /> {queue} guardado(s) sem internet. Toque para enviar.</button>
      )}
      {refused.length > 0 && (
        <div className="cm-offline warn">
          <TriangleAlert size={18} />
          <span>
            Não gravado, lance de novo: {refused.map((r) => `${byId[r.parishioner_id]?.name || "Coleta"} ${money(r.amount)} (${br(r.paid_on)})`).join("; ")}
          </span>
          <button className="text-button" onClick={() => { clearRejected(); setRefused([]); }}>Já anotei</button>
        </div>
      )}
      {waiting.length > 0 && (
        <Disclosure className="tm-wait" summary={<>{waiting.length} a conferir · {money(waiting.reduce((s, p) => s + Number(p.amount), 0))} <small>(só entra no saldo depois de confirmado)</small></>}>
          {waiting.slice().sort((a, b) => b.paid_on.localeCompare(a.paid_on)).map((p) => (
            <div key={p.id}>
              <span><b>{nameOf(p)}</b><small>{p.kind} · {(SOURCE[p.method] || SOURCE.Pix).label} · {br(p.paid_on)}</small></span>
              <strong>{money(p.amount)}</strong>
              {p.proof_path && <button className="text-button" onClick={() => onProof(p)}>Comprovante</button>}
              {canConfirm && <button className="secondary small" onClick={() => confirm(p)}><Check size={15} /> Confirmar</button>}
              {!p.proof_path && (admin || (p.user_id === session?.user?.id && p.parishioner_id)) && (
                <button className="icon-btn" aria-label="Excluir" onClick={() => setModal({ type: "remove", p })}><X size={16} /></button>
              )}
            </div>
          ))}
        </Disclosure>
      )}

      <section className="tm-card">
        <div className="tm-tools">
          <label className="search">
            <Search size={18} />
            <input
              ref={searchRef}
              value={query}
              placeholder="Nº do envelope ou nome"
              aria-label="Nº do envelope ou nome"
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key !== "Enter" || !list.length) return;
                const exact = list.find((p) => String(p.external_code) === q);
                const target = exact || (list.length === 1 ? list[0] : null);
                if (!target || closing) return;
                setMore(target.id);
                setTimeout(() => inputs.current[target.id]?.focus(), 0);
              }}
            />
          </label>
          {!closing && (
            <>
              <DateInput
                className="tm-date" required label="Data do recebimento" value={date || ""}
                min={comp + "-01"} max={weeks[weeks.length - 1].to < today ? weeks[weeks.length - 1].to : today}
                onChange={(v) => { setDate(v); setWeekKey(weekendOf(weeks, v).key); }}
              />
            </>
          )}
          <div className="segmented tm-filters" role="group" aria-label="Mostrar">
            {FILTERS.filter(([f]) => !(closing && f === "Falta")).map(([f, label]) => (
              <button key={f} className={filter === f ? "selected" : ""} aria-pressed={filter === f} onClick={() => setFilter(f)}>{label}</button>
            ))}
          </div>
        </div>
        <div className="tm-list">
          {list.map((p) => {
            const mine = given[p.id] || [];
            const open = !closing && p.active !== false && (!mine.length || more === p.id);
            return (
              <div className={"tm-row" + (mine.length ? " done" : "")} key={p.id}>
                <span className="tm-code">{p.external_code || "—"}</span>
                <button className="tm-name" onClick={() => onPerson(p)} data-tip="Vários meses, oferta ou comprovante">{p.name}</button>
                <div className="tm-right">
                  {mine.map(chip)}
                  {open && (
                    <>
                      <MoneyInput
                        ref={(el) => { inputs.current[p.id] = el; }}
                        label={`Valor de ${p.name}`}
                        value={values[p.id] || ""}
                        onChange={(v) => setValues((s) => ({ ...s, [p.id]: v }))}
                        onKeyDown={(e) => { if (e.key === "Enter") launch(p); if (e.key === "Escape") setMore(null); }}
                      />
                      <button
                        type="button"
                        role="checkbox"
                        aria-checked={!!pix[p.id]}
                        className={"tm-pix" + (pix[p.id] ? " on" : "")}
                        data-tip="Marque quando o dízimo veio por Pix, conferido no extrato do banco"
                        onClick={() => setPix((x) => ({ ...x, [p.id]: !x[p.id] }))}
                      >
                        {pix[p.id] ? <SquareCheck size={17} /> : <Square size={17} />} Pix bancário
                      </button>
                      <button className="tm-ok" aria-label={`Lançar ${pix[p.id] ? "Pix bancário" : "Balcão dízimo"} de ${p.name}`} disabled={!values[p.id] || saving === p.id} onClick={() => launch(p)}><Check size={19} /></button>
                    </>
                  )}
                  {!open && !closing && p.active !== false && (
                    <button className="tm-plus" aria-label={`Lançar outro valor de ${p.name}`} onClick={() => { setMore(p.id); setTimeout(() => inputs.current[p.id]?.focus(), 0); }}><Plus size={17} /></button>
                  )}
                </div>
              </div>
            );
          })}
          {!q && loose.length > 0 && (
            <div className="tm-row done"><span className="tm-code">—</span><span className="tm-name">Sem cadastro vinculado</span><div className="tm-right">{loose.map(chip)}</div></div>
          )}
          {!list.length && <p className="muted">Nenhum dizimista nesta lista.</p>}
        </div>
      </section>

      {modal && (
        <div className="modal-backdrop" onClick={() => !busy && setModal(null)}>
          <section className="modal tm-modal" role="dialog" aria-modal="true" aria-label="Confirmar" onClick={(e) => e.stopPropagation()}>
            {modal.type === "close" && (
              <>
                <h2>Fechar {monthLabel(comp)}</h2>
                <dl>
                  <div><dt>Total</dt><dd>{money(live.total)}</dd></div>
                  <div><dt>Levar à matriz ({pct}%)</dt><dd>{money(live.parish)}</dd></div>
                  <div><dt>Fica na capela ({100 - pct}%)</dt><dd>{money(live.chapel)}</dd></div>
                  <div><dt>Dizimistas</dt><dd>{live.givers}</dd></div>
                </dl>
                {waitingMonth.filter((p) => !p._queued).length > 0 && (
                  <p className="tm-alert"><TriangleAlert size={17} /> {waitingMonth.filter((p) => !p._queued).length} devolução(ões) a conferir ficam de fora e entram no próximo mês.</p>
                )}
                {queue > 0 ? (
                  <p className="tm-alert"><CloudOff size={17} /> Há lançamentos guardados sem internet neste aparelho. Envie antes de fechar.</p>
                ) : (
                  <p className="muted">Depois de fechado, os lançamentos não mudam. Só o Administrador pode reabrir.</p>
                )}
                <button className="primary full big" disabled={busy || queue > 0} onClick={closeMonth}><Lock size={18} /> Confirmar fechamento</button>
              </>
            )}
            {modal.type === "collect" && (
              <div className="tm-collect">
                <h2>Coleta sem nome</h2>
                <label>Valor<MoneyInput autoFocus value={collect.value} onChange={(value) => setCollect((c) => ({ ...c, value }))} onKeyDown={(e) => e.key === "Enter" && saveCollect()} /></label>
                <label>Data<DateInput required value={collect.date} max={today} onChange={(d) => setCollect((c) => ({ ...c, date: d }))} /></label>
                <label>Descrição<input value={collect.note} maxLength={120} onChange={(e) => setCollect((c) => ({ ...c, note: e.target.value }))} /></label>
                <button className="primary full big" disabled={busy || !moneyNumber(collect.value)} onClick={saveCollect}><Check size={18} /> Lançar coleta</button>
                <small className="muted">Entra como oferta em dinheiro, 100% da capela.</small>
                {collections.length > 0 && (
                  <div className="tm-right">
                    {collections.map((p) => (
                      <button key={p.id} className="tm-chip" disabled={!admin || p._queued} data-tip={p.note + (admin ? " · toque para excluir" : "")} onClick={() => setModal({ type: "remove", p })}>
                        {br(p.paid_on).slice(0, 5)} {money(p.amount)}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
            {modal.type === "reopen" && (
              <>
                <h2>Reabrir {monthLabel(comp)}?</h2>
                <p className="muted">Os lançamentos voltam a poder mudar e será preciso fechar de novo. A reabertura fica registrada.</p>
                <button className="primary full big" disabled={busy} onClick={reopen}><LockOpen size={18} /> Reabrir mês</button>
              </>
            )}
            {modal.type === "remove" && (
              <>
                <h2>Excluir lançamento?</h2>
                <p>{nameOf(modal.p)} · <b>{money(modal.p.amount)}</b> · {(SOURCE[modal.p.method] || SOURCE.Pix).label} · {br(modal.p.paid_on)}</p>
                <button className="primary full big" disabled={busy} onClick={() => remove(modal.p)}><X size={18} /> Excluir</button>
              </>
            )}
            <button className="secondary full" disabled={busy} onClick={() => setModal(null)}>Voltar</button>
          </section>
        </div>
      )}
    </div>
  );
}
