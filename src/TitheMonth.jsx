import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Banknote, CalendarDays, Check, CheckCheck, ChevronLeft, ChevronRight, CloudOff, FileSpreadsheet, FileText, Landmark, Lock, LockOpen, MessageCircle, MoreHorizontal,
  Plus, Download, Printer, Search, Share2, TriangleAlert, Trophy, Users, X,
} from "lucide-react";
import { dateKey } from "./domain";
import { isWaTest, monthLabel, monthStatus, titheMessage, waLink } from "./whatsapp";
import { mobile } from "./parishioner-life";
import MonthSplit from "./MonthSplit";
import { insertManyOrQueue, insertOrQueue, flush, queued, rejected, clearRejected } from "./offline-queue";
import { DateInput, Disclosure, MoneyInput } from "./ui";
import { moneyNumber } from "./masks";
import { giverOf, groupLaunches, launchDate, monthRows, monthsText, parseValue, shiftMonth, splitMonths, summary, weekMissed, weekendOf, weekends } from "./tithe-month";
import { titheReport, titheReportCsv } from "./tithe-report";
import { namesPdf, tithePdf } from "./tithe-pdf";

// Financeiro em uma tela só (Adm e Pastoral; web e app): saldo do mês, 60/40,
// fins de semana, lista de lançamento e fechamento. Fechar e reabrir: Adm e Pastoral (06/12/2026).
// Ofertas e contribuições (coleta, soma na capela): quem tem Tesouraria ou Administrador vê; só Pastoral do Dízimo, não.
// Relatório do mês por dizimista (PDF e Excel, só dízimo) sempre disponível: com valores ou só nomes.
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
// Quem já foi avisado no WhatsApp: fica anotado neste aparelho (o app não sabe se a mensagem foi enviada).
// A Qualidade anota à parte: teste lá não pode marcar ninguém como avisado na Produção.
const TOLD = isWaTest ? "capela-avisados-teste" : "capela-avisados";
const readTold = () => { try { return JSON.parse(localStorage.getItem(TOLD)) || []; } catch { return []; } };

export default function TitheMonth({
  db, session, people, payments, closings, items, percent, admin, canConfirm,
  offers = false, initialMonth, guard, notify, reload, onPerson, onProof, onReports, onSettings,
  readOnly = false, simulate = null, linkOf, goals = {}, onGoalSaved = () => {},
}) {
  const today = dateKey(new Date());
  const current = today.slice(0, 7);
  const startMonth = initialMonth && initialMonth < current ? initialMonth : current;
  const startWeek = startMonth === current ? weekendOf(weekends(current), today) : weekends(startMonth).at(-1);
  const [comp, setComp] = useState(startMonth);
  const [summaryOpen, setSummaryOpen] = useState(false);
  const weeks = useMemo(() => weekends(comp), [comp]);
  const [weekKey, setWeekKey] = useState(startWeek.key);
  const week = weeks.find((w) => w.key === weekKey) || weeks[0];
  const [date, setDate] = useState(() => launchDate(startWeek, today));
  const [pix, setPix] = useState({}); // dizimistas com "Pix bancário" marcado na linha
  const [filter, setFilter] = useState("Todos");
  const [query, setQuery] = useState("");
  const [values, setValues] = useState({});
  const [when, setWhen] = useState({}); // meses escolhidos na linha: { months, each }
  const [openWhen, setOpenWhen] = useState(null);
  const [told, setTold] = useState(readTold);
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
  const [goalValue, setGoalValue] = useState("");
  const searchRef = useRef(null);
  const inputs = useRef({});

  const all = useMemo(() => {
    const ids = new Set(payments.map((p) => p.id));
    return [...local.filter((p) => !ids.has(p.id)), ...payments].filter((p) => !gone.includes(p.id) && (offers || p.kind === "Dízimo"));
  }, [payments, local, gone, offers]);
  // Ofertas e contribuições não entram na divisão: ficam 100% na capela.
  const extras = summary(all.filter((p) => p.kind !== "Dízimo" && p.paid_on.slice(0, 7) === comp), people).total;
  const closing = closings.find((c) => c.competence === comp);
  const goal = Number(goals?.[comp]) || 0; // meta do mês que está na tela (migração 040); goals null = não carregou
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
  // Mês já devolvido antes (adiantado, ou lançado em outro mês do caixa): não é "Falta".
  const ahead = useMemo(() => {
    const inMonth = new Set(rows.map((p) => p.id)), m = {};
    all.forEach((p) => { if (p.kind === "Dízimo" && p.status === "Confirmado" && p.competence === comp && !inMonth.has(p.id)) m[giverOf(p, people)] = p; });
    return m;
  }, [all, rows, comp, people]);
  const monthsOf = (id) => when[id] || { months: [(date || today).slice(0, 7)], each: false };
  const tellOf = (person, g) => {
    const cel = person && mobile(person);
    return cel ? waLink(cel, titheMessage({ name: person.name, rows: g.rows }, linkOf(person.external_code))) : null;
  };
  const wasTold = (g) => g.rows.every((p) => told.includes(p.id));
  const markTold = (g) => setTold((old) => {
    const next = [...new Set([...old, ...g.rows.map((p) => p.id)])].slice(-3000);
    try { localStorage.setItem(TOLD, JSON.stringify(next)); } catch {}
    return next;
  });
  const q = plain(query.trim());
  const match = (p) => {
    const g = given[p.id];
    if (filter === "Todos") return true;
    if (filter === "Falta") return !g && !ahead[p.id];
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
    } catch (error) { notify(error.message, "erro"); }
  }
  useEffect(() => {
    if (readOnly || !db || !session?.user?.id) return;
    let kept;
    try {
      kept = queued(session.user.id);
      setRefused(rejected(session.user.id));
      setQueue(kept.length);
    } catch (error) { notify(error.message, "erro"); return; }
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
    if (saving || (!simulate && !guard({ offline: true }))) return;
    const { months, each } = monthsOf(person.id);
    const parts = splitMonths(amount, months, each);
    if (!parts.length) return notify(months.length ? "O valor é pequeno demais para dividir." : "Marque pelo menos um mês.");
    if (!date || date > today) return notify("A data não pode ser futura.");
    setSaving(person.id);
    // Balcão e Pix conferido no extrato entram confirmados (equipe; migração 026).
    const method = pix[person.id] ? "Pix" : "Dinheiro";
    const rows = parts.map((x) => ({
      id: crypto.randomUUID(), kind: "Dízimo", amount: x.amount, paid_on: date, competence: x.competence,
      parishioner_id: person.id, user_id: session?.user?.id || "demo", method, status: "Confirmado",
    }));
    const r = simulate ? (simulate.add(rows), "ok") : await insertManyOrQueue(db, rows);
    setSaving(null);
    if (r !== "ok" && r !== "fila") return notify(r, "erro");
    if (!simulate) {
      setLocal((l) => [...rows.map((row) => ({ ...row, _queued: r === "fila" })), ...l]);
      setQueue(queued(session.user.id).length);
    }
    setWhen((w) => ({ ...w, [person.id]: undefined }));
    setOpenWhen(null);
    setValues((v) => ({ ...v, [person.id]: "" }));
    setPix((x) => ({ ...x, [person.id]: false }));
    setMore(null);
    setQuery("");
    searchRef.current?.focus({ preventScroll: true });
    notify(`${person.name.split(" ")[0]}: ${money(groupLaunches(rows)[0].amount)}${rows.length > 1 ? ` em ${rows.length} meses` : ""} · ${SOURCE[method].label}${r === "fila" ? " guardado no aparelho até a internet voltar." : " lançado."}`);
    if (r === "ok" && !simulate) reload();
  }

  // Coleta da celebração, sem dizimista: entra como Oferta em dinheiro (100% da capela).
  // Meta do dízimo do mês na tela (19/12/2026: uma por mês): no app do dizimista aparece só total x meta.
  async function saveGoal() {
    const g = moneyNumber(goalValue) || null;
    if (readOnly || simulate || !db) { onGoalSaved(comp, g); setModal(null); return notify("Exemplo: a meta não é gravada."); }
    if (busy || !guard()) return;
    setBusy(true);
    const { error } = await db.rpc("set_tithe_goal", { p_goal: g, p_competence: comp });
    setBusy(false);
    if (error) return notify("Não foi possível salvar a meta. Tente de novo.");
    onGoalSaved(comp, g); setModal(null);
    notify(g ? `Meta de ${monthLabel(comp)} salva.` : `Meta de ${monthLabel(comp)} retirada.`);
  }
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
    if (r !== "ok" && r !== "fila") return notify(r, "erro");
    setLocal((l) => [{ ...row, _queued: r === "fila" }, ...l]);
    setQueue(queued(session.user.id).length);
    setCollect((c) => ({ ...c, value: "" }));
    notify(`Coleta de ${money(amount)} ${r === "fila" ? "guardada no aparelho até a internet voltar." : "lançada."}`);
    if (r === "ok") reload();
  }
  const collections = all.filter((p) => p.kind === "Oferta" && !p.parishioner_id && p.note && p.paid_on.slice(0, 7) === comp)
    .sort((a, b) => b.paid_on.localeCompare(a.paid_on));

  const canRemove = (p) =>
    !closing && !p.proof_path && !p._queued && (admin || (p.user_id === (session?.user?.id || "demo") && p.parishioner_id));
  async function remove(list) {
    const ids = list.map((p) => p.id);
    if (simulate) { simulate.remove(ids); setModal(null); return notify("Lançamento excluído."); }
    if (!guard()) return;
    setBusy(true);
    const { data, error } = await db.from("contributions").delete().in("id", ids).select("id");
    setBusy(false);
    setModal(null);
    if (error) return notify(error.message, "erro");
    if (!data?.length) return notify("Este lançamento só pode ser excluído por quem lançou ou pelo Administrador.");
    setGone((g) => [...g, ...data.map((x) => x.id)]);
    notify(data.length < ids.length ? `${data.length} de ${ids.length} excluídos. Os outros só o Administrador exclui.` : ids.length > 1 ? `${ids.length} lançamentos excluídos. Ficou registrado no histórico.` : "Lançamento excluído. A exclusão ficou registrada no histórico.");
    reload();
  }
  async function confirm(p) {
    if (!guard()) return;
    const { error } = await db.from("contributions").update({ status: "Confirmado" }).eq("id", p.id);
    if (error) return notify(error.message, "erro");
    notify("Recebimento confirmado.");
    reload();
  }
  async function closeMonth() {
    if (!guard()) return;
    setBusy(true);
    const { error } = await db.rpc("close_month", { p_competence: comp, p_total: live.total });
    await reload();
    setBusy(false);
    if (error) return notify(error.message, "erro");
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
    if (error) notify(error.message, "erro");
    else notify(`${monthLabel(comp)} reaberto.`);
  }

  const [onlyNames, setOnlyNames] = useState(false);
  const report = useMemo(() => titheReport(rows, people), [rows, people]);
  const reportStatus = closing
    ? `Mês fechado em ${new Date(closing.closed_at).toLocaleDateString("pt-BR")}${closing.closer_name ? " por " + closing.closer_name : ""}`
    : "PRÉVIA: mês ainda aberto, os valores podem mudar";

  // PDF gerado no próprio aparelho. names = só os nomes (mural e grupos), sem valores.
  function makePdf(names) {
    const issued = new Date().toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" });
    const early = Object.keys(ahead).filter((id) => byId[id] && !report.lines.some((l) => l.id === id));
    const late = waiting.filter((p) => p.paid_on.startsWith(comp));
    const bytes = names
      ? namesPdf({ comp, issued, sample: !!simulate, names: [...report.lines.filter((l) => l.id && byId[l.id]).map((l) => l.name), ...early.map((id) => byId[id].name)] })
      : tithePdf({
        comp, report, total, pct, issued, sample: !!simulate, status: reportStatus, closed: !!closing,
        pending: { count: late.length, total: late.reduce((s, p) => s + Math.round(Number(p.amount) * 100), 0) / 100 },
        ahead: early.map((id) => ({ name: byId[id].name, date: ahead[id].paid_on })).sort((a, b) => a.name.localeCompare(b.name, "pt-BR")),
      });
    return new File([bytes], `${names ? "dizimistas" : "relatorio-dizimo"}-${monthLabel(comp).replace("/", "-")}.pdf`, { type: "application/pdf" });
  }
  async function sharePdf(names) {
    const file = makePdf(names);
    if (!navigator.canShare?.({ files: [file] })) { savePdf(names); return notify("PDF baixado. Anexe na conversa do WhatsApp."); }
    try {
      await navigator.share({ files: [file], title: `${names ? "Dizimistas" : "Relatório do dízimo"} · ${monthLabel(comp)}` });
    } catch (e) {
      if (e?.name !== "AbortError") { savePdf(names); notify("Não deu para compartilhar direto. O PDF foi baixado: anexe na conversa."); }
    }
  }
  function savePdf(names) {
    const file = makePdf(names), a = document.createElement("a");
    a.href = URL.createObjectURL(file);
    a.download = file.name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  }
  function printPdf(names) {
    const url = URL.createObjectURL(makePdf(names));
    if (!window.open(url, "_blank")) { URL.revokeObjectURL(url); return notify("Permita abrir janelas para ver o relatório."); }
    setTimeout(() => URL.revokeObjectURL(url), 600000);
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
  // Lançamentos juntos (ex.: 3 meses de uma vez) viram uma etiqueta só, com os meses.
  const chips = (list) => groupLaunches(list).map((g) => {
    if (g.rows.length === 1 && g.first.competence === comp) return chip(g.first);
    const src = SOURCE[g.first.method] || SOURCE.Pix;
    return (
      <button key={g.first.id} className={"tm-chip " + (g.first.method === "Dinheiro" ? "balcao" : "pix") + (g.first.status === "Pendente" ? " wait" : "")}
        onClick={() => setModal({ type: "group", g })} data-tip={`${br(g.first.paid_on)} · ${src.label} · ${monthsText(g.months)}`}>
        {g.first._queued ? <CloudOff size={14} /> : <src.I size={14} />}
        {money(g.amount)}
        <small>{monthsText(g.months, true)}</small>
      </button>
    );
  });
  // Aviso no WhatsApp: abre a conversa com a mensagem pronta; a equipe confere e toca em enviar.
  const tell = (person, list) => groupLaunches(list.filter((p) => p.status === "Confirmado" && !p._queued)).map((g) => {
    const link = tellOf(person, g);
    if (!link) return null;
    const done = wasTold(g);
    return (
      <a key={"w" + g.first.id} className={"tm-tell" + (done ? " done" : "")} href={link} target="_blank" rel="noopener noreferrer" onClick={() => markTold(g)}
        aria-label={`${done ? "Avisar de novo" : "Avisar"} ${person.name} no WhatsApp`} data-tip={done ? "Já aberto no WhatsApp. Toque para avisar de novo." : "Abre o WhatsApp com a mensagem pronta"}>
        {done ? <CheckCheck size={16} /> : <MessageCircle size={16} />} {done ? "Avisado" : "Avisar"}
      </a>
    );
  });
  // Quem lançou neste fim de semana e ainda não foi avisado.
  const weekGroups = Object.entries(weekRows.reduce((m, p) => ((m[giverOf(p, people)] ||= []).push(p), m), {}))
    .flatMap(([id, list]) => groupLaunches(list.filter((p) => p.status === "Confirmado" && !p._queued)).map((g) => ({ g, person: byId[id] })))
    .filter((x) => x.person).sort((a, b) => a.person.name.localeCompare(b.person.name, "pt-BR"));
  const toTell = weekGroups.filter(({ g, person }) => !wasTold(g) && tellOf(person, g));
  const nameOf = (p) => byId[giverOf(p, people)]?.name || p.note || "Sem cadastro vinculado";

  // Parte do mês recebida no balcão; o resto é Pix. Sem nada lançado, não mostra.
  const cashShare = Number(total.total) > 0 ? Math.round((Number(total.cash) / Number(total.total)) * 100) : null;

  return (
    <div className={"tm tm-launch" + (summaryOpen ? " open" : "")}>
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
            <button className="secondary" disabled={!(live.total > 0)} onClick={() => setModal({ type: "close" })}><Lock size={17} /> Fechar mês</button>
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

      {/* Só no celular: o resumo vem recolhido para a busca ficar perto do topo. */}
      <button type="button" className="tm-sum-bar" aria-expanded={summaryOpen} aria-controls="tm-resumo" onClick={() => setSummaryOpen(!summaryOpen)}>
        {summaryOpen ? <b>Resumo do mês</b> : (
          <>
            <span><small>{closing ? "Mês fechado" : "Saldo do mês"}</small><b>{money(total.total)}</b></span>
            <span><small>Devolveram</small><b>{total.givers} de {active.length}</b></span>
          </>
        )}
        <em>{summaryOpen ? "Recolher" : "Ver resumo"} <ChevronRight size={16} aria-hidden="true" /></em>
      </button>
      <section className="tm-kpis" id="tm-resumo" aria-label="Resumo do mês">
        <div className="tm-main">
          <div className="tm-saldo">
            <small>{closing ? <><Lock size={13} /> Mês fechado em {new Date(closing.closed_at).toLocaleDateString("pt-BR")}</> : "Saldo do mês"}</small>
            <b>{money(total.total)}</b>
            {extras > 0 && <p className="tm-extra">+ {money(extras)} em ofertas da capela</p>}
          </div>
          <div className="tm-part">
            <div className="tm-split" aria-hidden="true"><i style={{ width: pct + "%" }} /></div>
            <div className="tm-shares">
              <span><small>Matriz {pct}%</small><b>{money(total.parish)}</b></span>
              <span><small>Capela {100 - pct}%{extras > 0 ? " + ofertas" : ""}</small><b>{money(Number(total.chapel) + extras)}</b></span>
            </div>
          </div>
          {goals && (goal > 0 || !closing) && (
            <button type="button" className="tm-goal" disabled={!!closing} onClick={() => { setGoalValue(goal ? money(goal) : ""); setModal({ type: "goal" }); }}>
              {goal > 0
                ? <>{Number(total.total) >= goal && <span className="tm-won"><Trophy size={15} /> Meta batida!</span>}Meta do mês {money(goal)} · <b>{Math.floor((Number(total.total) / goal) * 100)}%</b>{!closing && <> <u>Alterar</u></>}</>
                : <><u>Cadastrar a meta deste mês</u> (aparece no app do dizimista)</>}
            </button>
          )}
        </div>
        <div className="tm-kpi"><small>Devolveram</small><b>{total.givers}</b><span>de {active.length} dizimistas</span></div>
        <div className="tm-kpi"><small><Banknote size={15} /> Balcão dízimo</small><b>{money(total.cash)}</b>{cashShare != null && <span>{cashShare}% do mês</span>}</div>
        <div className="tm-kpi"><small><Landmark size={15} /> Pix bancário</small><b>{money(total.pix)}</b>{cashShare != null && <span>{100 - cashShare}% do mês</span>}</div>
      </section>

      <nav className="tm-weeks" aria-label="Fins de semana">
        {weeks.map((w) => {
          const s = summary(rows.filter((p) => p.paid_on >= w.from && p.paid_on <= w.to), people, pct);
          // Mês em aberto com semana que passou sem nenhum lançamento: vermelho, como no Painel.
          const missed = !closing && (comp === current || rows.length > 0) && weekMissed(w, rows, all, today);
          return (
            <button key={w.key} className={(w.key === week.key ? "selected" : "") + (missed ? " missed pulse-red" : "")} aria-pressed={w.key === week.key} disabled={!launchDate(w, today)} onClick={() => pickWeek(w)}>
              <small>{missed && <TriangleAlert size={13} aria-hidden="true" />}{w.label}</small>{missed ? <b><span className="tm-missed-long">Sem lançamento</span><span className="tm-missed-short">Falta</span></b> : <b>{money(s.total).replace(/^R\$\s*/, "")}</b>}
            </button>
          );
        })}
      </nav>
      <p className="tm-week-line">
        Fim de semana {week.label}: <b>{money(weekSum.total)}</b> · {weekSum.givers} dizimista{weekSum.givers === 1 ? "" : "s"} · balcão {money(weekSum.cash)} · Pix bancário {money(weekSum.pix)}
        {late.length > 0 && <> · inclui no mês {money(summary(late, people).total)} de mês já fechado</>}
      </p>

      {toTell.length > 0 && (
        <button className="tm-tell-bar" onClick={() => setModal({ type: "tell" })}>
          <MessageCircle size={19} /> <span><b>{toTell.length === 1 ? "1 dizimista para avisar" : `${toTell.length} dizimistas para avisar`}</b> que o dízimo foi registrado</span> <ChevronRight size={18} />
        </button>
      )}
      {queue > 0 && (
        <button className="cm-offline" onClick={sync}><CloudOff size={18} /> {queue} guardado(s) sem internet. Toque para enviar.</button>
      )}
      {refused.length > 0 && (
        <div className="cm-offline warn">
          <TriangleAlert size={18} />
          <span>
            Não gravado, lance de novo: {refused.map((r) => `${byId[r.parishioner_id]?.name || "Coleta"} ${money(r.amount)} (${br(r.paid_on)})`).join("; ")}
          </span>
          <button className="text-button" onClick={() => { try { clearRejected(session?.user?.id); setRefused([]); } catch (e) { notify(e.message, "erro"); } }}>Já anotei</button>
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
              placeholder="Nº do dizimista ou nome"
              aria-label="Nº do dizimista ou nome"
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
            const w = monthsOf(p.id);
            return (
              <div className={"tm-row" + (mine.length ? " done" : "") + (openWhen === p.id ? " opened" : "")} key={p.id}>
                <span className="tm-code">{p.external_code || "—"}</span>
                <div className="tm-who">
                  <button className="tm-name" onClick={() => onPerson(p)} data-tip={admin ? "Vários meses, oferta ou comprovante" : "Vários meses ou comprovante"}>{p.name}</button>
                  {!mine.length && ahead[p.id] && <span className="tm-ahead" data-tip={`Recebido em ${br(ahead[p.id].paid_on)}`}><Check size={14} /> {monthsText([comp]).split(" ")[0]} já devolvido</span>}
                </div>
                {open ? (
                  <button type="button" className={"tm-when" + (w.months.length > 1 ? " many" : "")} aria-expanded={openWhen === p.id} aria-label={`Meses de ${p.name}: ${monthsText(w.months) || "nenhum"}`}
                    data-tip="Um mês, vários ou o ano todo" onClick={() => setOpenWhen(openWhen === p.id ? null : p.id)}>
                    <CalendarDays size={16} /> {monthsText(w.months, true) || "Escolher mês"} <ChevronRight size={15} />
                  </button>
                ) : <span className="tm-when-none" />}
                <div className="tm-right">
                  {chips(mine)}
                  {tell(p, mine)}
                  {open && (
                    <>
                      <MoneyInput
                        ref={(el) => { inputs.current[p.id] = el; }}
                        label={`Valor de ${p.name}`}
                        value={values[p.id] || ""}
                        onChange={(v) => setValues((s) => ({ ...s, [p.id]: v }))}
                        onKeyDown={(e) => { if (e.key === "Enter") launch(p); if (e.key === "Escape") setMore(null); }}
                      />
                      <div className="tm-way" role="radiogroup" aria-label={`Forma de ${p.name}`}>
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
                {open && openWhen === p.id && (
                  <div className="tm-panel">
                    <MonthSplit months={w.months} each={w.each} amount={Math.round(parseValue(values[p.id] || "") * 100) / 100} current={current}
                      statusOf={(c) => monthStatus(all, p.id, c)} onChange={(v) => setWhen((s) => ({ ...s, [p.id]: v }))} />
                    <button type="button" className="primary big" disabled={!values[p.id] || !w.months.length || saving === p.id} onClick={() => launch(p)}><Check size={18} /> Lançar {w.months.length > 1 ? `${w.months.length} meses` : "dízimo"}</button>
                  </div>
                )}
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
            {modal.type === "goal" && (
              <div className="tm-collect">
                <h2>Meta do dízimo de {monthLabel(comp)}</h2>
                <label>Meta do mês<MoneyInput autoFocus value={goalValue} onChange={setGoalValue} onKeyDown={(e) => e.key === "Enter" && saveGoal()} /></label>
                <button className="primary full big" disabled={busy} onClick={saveGoal}><Check size={18} /> Salvar meta</button>
                <small className="muted">Vale só para este mês. No app do dizimista aparecem o total recebido, a meta e a divisão entre matriz e capela. Nenhum nome nem valor de ninguém. Deixe em branco para tirar a meta.</small>
              </div>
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
                <h2><FileText size={20} /> Relatório mensal do dízimo</h2>
                <p className="muted">{monthLabel(comp)} · {report.lines.length} dizimista{report.lines.length === 1 ? "" : "s"} · {money(total.total)}</p>
                <p className={closing ? "muted" : "tm-alert"}>{!closing && <TriangleAlert size={17} />} {reportStatus}.</p>
                <div className="ms-mode" role="radiogroup" aria-label="Versão do relatório">
                  {[[false, FileText, "Com valores", "equipe e matriz"], [true, Users, "Só os nomes", "mural e grupos"]].map(([v, I, t, h]) => (
                    <button type="button" key={t} role="radio" aria-checked={onlyNames === v} className={onlyNames === v ? "on" : ""} onClick={() => setOnlyNames(v)}><I size={18} /><span><b>{t}</b><small>{h}</small></span></button>
                  ))}
                </div>
                <p className="muted">{onlyNames
                  ? "Agradecimento com os nomes em ordem alfabética. Não mostra valores, número do carnê nem quem não devolveu."
                  : "Cada dizimista com data, meses, forma e valor, divisão com a matriz e espaço para assinar. Não envie em grupos."}</p>
                <button className="primary full big" onClick={() => sharePdf(onlyNames)}><Share2 size={18} /> Compartilhar PDF</button>
                <button className="secondary full big" onClick={() => printPdf(onlyNames)}><Printer size={18} /> Abrir para imprimir</button>
                <div className="tm-report-more">
                  <button className="text-button" onClick={() => savePdf(onlyNames)}><Download size={17} /> Baixar PDF</button>
                  {!onlyNames && <button className="text-button" onClick={csv}><FileSpreadsheet size={17} /> Baixar Excel</button>}
                </div>
              </div>
            )}
            {modal.type === "reopen" && (
              <>
                <h2>Reabrir {monthLabel(comp)}?</h2>
                <p className="muted">Os lançamentos voltam a poder mudar e será preciso fechar de novo. A reabertura fica registrada.</p>
                <button className="primary full big" disabled={busy} onClick={reopen}><LockOpen size={18} /> Reabrir mês</button>
              </>
            )}
            {modal.type === "group" && (
              <>
                <h2>{nameOf(modal.g.first)}</h2>
                <p>{money(modal.g.amount)} · {(SOURCE[modal.g.first.method] || SOURCE.Pix).label} · recebido em {br(modal.g.first.paid_on)}</p>
                <dl>{modal.g.rows.map((p) => <div key={p.id}><dt>{monthLabel(p.competence)}</dt><dd>{money(p.amount)}</dd></div>)}</dl>
                {modal.g.rows.every(canRemove) && <button className="secondary full big" disabled={busy} onClick={() => remove(modal.g.rows)}><X size={18} /> {modal.g.rows.length > 1 ? `Excluir os ${modal.g.rows.length} meses` : "Excluir lançamento"}</button>}
              </>
            )}
            {modal.type === "tell" && (
              <div className="tm-tell-list">
                <h2>Avisar no WhatsApp</h2>
                <p className="muted">Toque em Avisar: abre a conversa com a mensagem pronta. Confira e envie. Depois volte aqui para o próximo.</p>
                <ul>{weekGroups.map(({ g, person }) => (
                  <li key={g.first.id}>
                    <span><b>{person.name}</b><small>{money(g.amount)} · {monthsText(g.months)}</small></span>
                    {tellOf(person, g) ? tell(person, g.rows) : <small className="dh-nocel">sem celular</small>}
                  </li>
                ))}</ul>
                {weekGroups[0] && <Disclosure summary="Ver o texto da mensagem"><p className="tm-msg">{titheMessage({ name: weekGroups[0].person.name, rows: weekGroups[0].g.rows }, linkOf(weekGroups[0].person.external_code))}</p></Disclosure>}
              </div>
            )}
            {modal.type === "remove" && (
              <>
                <h2>Excluir lançamento?</h2>
                <p>{nameOf(modal.p)} · <b>{money(modal.p.amount)}</b> · {(SOURCE[modal.p.method] || SOURCE.Pix).label} · {br(modal.p.paid_on)}</p>
                <button className="primary full big" disabled={busy} onClick={() => remove([modal.p])}><X size={18} /> Excluir</button>
              </>
            )}
            <button className="secondary full" disabled={busy} onClick={() => setModal(null)}>Voltar</button>
          </section>
        </div>
      )}
    </div>
  );
}
