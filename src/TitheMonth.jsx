import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Banknote, Check, ChevronLeft, ChevronRight, CloudOff, FileSpreadsheet, FileText, Landmark, Lock, LockOpen, MoreHorizontal,
  Plus, Printer, Search, TriangleAlert, X,
} from "lucide-react";
import { dateKey } from "./domain";
import { monthLabel } from "./whatsapp";
import { insertOrQueue, flush, queued, rejected, clearRejected } from "./offline-queue";
import { DateInput, Disclosure, MoneyInput } from "./ui";
import { moneyNumber } from "./masks";
import { giverOf, launchDate, monthRows, parseValue, shiftMonth, summary, weekendOf, weekends } from "./tithe-month";
import { titheReport, titheReportCsv } from "./tithe-report";

// Financeiro em uma tela só (Adm e Pastoral; web e app): saldo do mês, 60/40,
// fins de semana, lista de lançamento e fechamento. Fechar e reabrir: Adm e Pastoral (06/12/2026).
// Ofertas e contribuições (coleta, soma na capela): só o Administrador vê aqui; a Pastoral do Dízimo, não.
// Relatório "Dízimo · Fechamento do mês" (PDF e Excel, só dízimo) sempre disponível.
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
  offers = false, initialMonth, guard, notify, reload, onPerson, onProof, onReports, onSettings,
  readOnly = false,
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
  const [queue, setQueue] = useState(0);
  const [refused, setRefused] = useState([]);
  const [modal, setModal] = useState(null);
  const [menu, setMenu] = useState(false);
  const [collect, setCollect] = useState({ value: "", note: "", date: today });
  const [busy, setBusy] = useState(false);
  const searchRef = useRef(null);
  const inputs = useRef({});

  const all = useMemo(() => {
    const ids = new Set(payments.map((p) => p.id));
    return [...local.filter((p) => !ids.has(p.id)), ...payments].filter((p) => !gone.includes(p.id) && (offers || p.kind === "Dízimo"));
  }, [payments, local, gone, offers]);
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
    if (!db || readOnly || !session?.user?.id) return;
    try {
    const uid = session.user.id;
    const r = await flush(db, uid);
    setQueue(r.left);
    setRefused(rejected(uid));
    if (r.sent) {
      // O que foi recusado deixa de contar; o que foi enviado vem do banco.
      const keep = new Set(queued(uid).map((x) => x.id));
      await reload();
      setLocal((l) => l.filter((x) => !x._queued || keep.has(x.id)));
      notify(`${r.sent} lançamento(s) guardado(s) sem internet foram enviados.`);
    } else if (r.refused) {
      const keep = new Set(queued(uid).map((x) => x.id));
      setLocal((l) => l.filter((x) => !x._queued || keep.has(x.id)));
    }
    } catch (error) { notify(error.message); }
  }
  useEffect(() => {
    if (readOnly || !db || !session?.user?.id) return;
    let kept;
    try {
      kept = queued(session.user.id);
      setRefused(rejected(session.user.id));
      setQueue(kept.length);
    } catch (error) { notify(error.message); return; }
    if (kept.length) setLocal((l) => [...kept.filter((r) => !l.some((x) => x.id === r.id)).map((r) => ({ ...r, _queued: true })), ...l]);
    sync();
    window.addEventListener("online", sync);
    return () => window.removeEventListener("online", sync);
  }, [db, readOnly, session?.user?.id]);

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
    setQueue(queued(session.user.id).length);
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
    setQueue(queued(session.user.id).length);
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

  const report = useMemo(() => titheReport(rows, people), [rows, people]);
  const reportTitle = `Relatório dízimo · Fechamento do mês · ${monthLabel(comp)}`;
  const reportStatus = closing
    ? `Mês fechado em ${new Date(closing.closed_at).toLocaleDateString("pt-BR")}${closing.closer_name ? " por " + closing.closer_name : ""}`
    : "PRÉVIA: mês ainda aberto, os valores podem mudar";

  function print() {
    const w = window.open("", "_blank");
    if (!w) return notify("Permita abrir janelas para gerar o relatório.");
    const dates = (l) => l.items.map((i) => br(i.date).slice(0, 5)).join(", ");
    w.document.write(`<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>${esc(reportTitle)}</title>
<style>body{font-family:Arial,sans-serif;color:#152038;max-width:860px;margin:28px auto;padding:0 20px}h1{font-size:19px;margin:0}
h2{font-size:15px;margin:2px 0 0;font-weight:normal}p{color:#5b6478;margin:4px 0 14px}.prev{color:#9a5b00;font-weight:bold}
table{width:100%;border-collapse:collapse;font-size:12.5px}th,td{padding:6px;border-bottom:1px solid #e6eaf2;text-align:left;vertical-align:top}
th{background:#f3f6fb}.v{text-align:right;white-space:nowrap}.d{color:#5b6478}.s{margin-bottom:18px;font-size:14px;max-width:420px}.s b{font-size:16px}
tfoot td{font-weight:bold;border-top:2px solid #152038}.sign{display:flex;gap:40px;margin-top:64px}.sign div{flex:1;border-top:1px solid #152038;text-align:center;padding-top:6px;font-size:12px}
button{margin:20px 0;padding:12px 20px}tr{break-inside:avoid}@media print{button{display:none}}</style></head><body>
<h1>Capela Nossa Senhora Aparecida · Bairro União · Palotina</h1>
<h2><b>Relatório dízimo · Fechamento do mês</b> · ${esc(monthLabel(comp))}</h2>
<p class="${closing ? "" : "prev"}">${esc(reportStatus)}</p>
<p>Somente devolução do dízimo.${offers ? " Ofertas e contribuições não entram neste relatório (ficam 100% na capela)." : ""}</p>
<table class="s"><tr><td>Total do dízimo</td><td class="v"><b>${money(total.total)}</b></td></tr>
<tr><td>Balcão dízimo</td><td class="v">${money(total.cash)}</td></tr><tr><td>Pix bancário</td><td class="v">${money(total.pix)}</td></tr>
<tr><td>Matriz (${pct}%)</td><td class="v"><b>${money(total.parish)}</b></td></tr><tr><td>Capela (${100 - pct}%)</td><td class="v">${money(total.chapel)}</td></tr>
<tr><td>Dizimistas que devolveram</td><td class="v">${report.lines.length}</td></tr></table>
<table><thead><tr><th>Nº</th><th>Dizimista</th><th>Dias</th><th class="v">Balcão dízimo</th><th class="v">Pix bancário</th><th class="v">Total</th></tr></thead><tbody>
${report.lines.map((l) => `<tr><td>${esc(l.code)}</td><td>${esc(l.name)}</td><td class="d">${esc(dates(l))}</td><td class="v">${l.cash ? money(l.cash) : ""}</td><td class="v">${l.pix ? money(l.pix) : ""}</td><td class="v">${money(l.total)}</td></tr>`).join("")}
</tbody><tfoot><tr><td></td><td>Total</td><td></td><td class="v">${money(total.cash)}</td><td class="v">${money(total.pix)}</td><td class="v">${money(total.total)}</td></tr></tfoot></table>
<div class="sign"><div>Capela</div><div>Secretaria paroquial</div></div>
<p>Emitido em ${new Date().toLocaleString("pt-BR")}.</p>
<button onclick="print()">Imprimir ou salvar em PDF</button></body></html>`);
    w.document.close();
  }
  function csv() {
    const text = titheReportCsv(report, { label: monthLabel(comp), total: total.total, parish: total.parish, chapel: total.chapel, pct });
    const blob = new Blob(["\ufeff" + text], { type: "text/csv;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `relatorio-dizimo-fechamento-${comp}.csv`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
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
          <button className={closing ? "primary" : "secondary"} onClick={() => setModal({ type: "report" })}><FileText size={17} /> Relatório do mês</button>
          {closing ? (
            <button className="secondary" onClick={() => setModal({ type: "reopen" })}><LockOpen size={17} /> Reabrir mês</button>
          ) : (
            <button className="primary" disabled={!(live.total > 0)} onClick={() => setModal({ type: "close" })}><Lock size={17} /> Fechar mês</button>
          )}
          <div className="tm-menu">
            <button className="icon-btn" aria-label="Mais opções" aria-expanded={menu} onClick={() => setMenu(!menu)}><MoreHorizontal size={20} /></button>
            {menu && (
              <div className="tm-pop" onClick={() => setMenu(false)}>
                {offers && <button onClick={() => { setCollect({ value: "", note: "Coleta da celebração", date: date || today }); setModal({ type: "collect" }); }}>Coleta sem nome</button>}
                <button onClick={onReports}>Relatórios e alterações</button>
                {admin && <button onClick={onSettings}>Pix e WhatsApp</button>}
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
          <button className="text-button" onClick={() => { try { clearRejected(session?.user?.id); setRefused([]); } catch (e) { notify(e.message); } }}>Já anotei</button>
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
                <button className="tm-name" onClick={() => onPerson(p)} data-tip={offers ? "Vários meses, oferta ou comprovante" : "Vários meses ou comprovante"}>{p.name}</button>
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
                      <div className="tm-method" role="radiogroup" aria-label={`Forma de ${p.name}`}>
                        {[[false, "Dinheiro", Banknote, "Entregue na capela"], [true, "Pix", Landmark, "Conferido no extrato do banco"]].map(([v, label, I, tip]) => (
                          <button key={label} type="button" role="radio" aria-checked={!!pix[p.id] === v} className={!!pix[p.id] === v ? "on" : ""} data-tip={tip}
                            onClick={() => { setPix((x) => ({ ...x, [p.id]: v })); inputs.current[p.id]?.focus(); }}>
                            <I size={17} /> {label}
                          </button>
                        ))}
                      </div>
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
                  <p className="muted">Depois de fechado, os lançamentos não mudam. Se precisar corrigir algo, é só reabrir o mês.</p>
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
            {modal.type === "report" && (
              <div className="tm-report">
                <h2><FileText size={20} /> Relatório dízimo · Fechamento do mês</h2>
                <p className="muted">{monthLabel(comp)} · {report.lines.length} dizimista{report.lines.length === 1 ? "" : "s"} · {money(total.total)}</p>
                <p className={closing ? "muted" : "tm-alert"}>{!closing && <TriangleAlert size={17} />} {reportStatus}.</p>
                <p className="muted">Para levar à matriz e lançar no sistema central.{offers && " Só dízimo: ofertas e contribuições não entram."}</p>
                <button className="primary full big" onClick={print}><Printer size={18} /> Imprimir ou salvar PDF</button>
                <button className="secondary full big" onClick={csv}><FileSpreadsheet size={18} /> Baixar Excel</button>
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
