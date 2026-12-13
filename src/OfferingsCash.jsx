import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowDownCircle, ArrowUpCircle, Banknote, ChevronLeft, ChevronRight, FileSpreadsheet, FileText,
  Landmark, Printer, Trash2, Wallet,
} from "lucide-react";
import { DateInput, MoneyInput, askConfirm } from "./ui";
import { moneyNumber } from "./masks";
import { dateKey } from "./domain";
import { monthLabel } from "./whatsapp";
import { fetchAll } from "./fetch-all";
import { isLocalReal, realCopy } from "./local-data";
import { subscribeLive } from "./live";
import { insertOnce } from "./insert-once";
import { shiftMonth } from "./tithe-month";
import { CELEBRATIONS, EXPENSE_CATEGORIES, byCategory, cashCsv, cashMonth, cashYear, movements } from "./cash";

// Caixa das ofertas (06/12/2026). QUEM VÊ: Tesouraria de ofertas e Administrador; web e app.
// A Agente de Pastoral e o Dizimista não têm esta tela (menu + render em main.jsx, RLS na
// migração 029). Entradas = ofertas/contribuições confirmadas; saídas = despesas (cash_expenses).
const money = (n) => Number(n || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const short = (n) => Number(n).toLocaleString("pt-BR", { maximumFractionDigits: 0 });
const br = (d) => d.split("-").reverse().join("/");
const esc = (t) => String(t ?? "").replace(/[&<>"]/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[ch]);

function demoCash() {
  const today = dateKey(new Date());
  const entries = [];
  const expenses = [];
  for (let back = 11; back >= 0; back--) {
    const comp = shiftMonth(today.slice(0, 7), -back);
    [6, 13, 20, 27].forEach((d, i) => {
      const day = `${comp}-${String(d).padStart(2, "0")}`;
      if (day <= today) entries.push({ id: `e${comp}${i}`, kind: "Oferta", status: "Confirmado", method: i % 3 ? "Dinheiro" : "Pix", amount: 140 + ((back + i) % 5) * 22, paid_on: day, note: i % 2 ? "Culto · coleta" : "Missa · coleta" });
    });
    const d1 = `${comp}-09`, d2 = `${comp}-18`;
    if (d1 <= today) expenses.push({ id: `x${comp}1`, spent_on: d1, amount: 95 + (back % 4) * 30, category: "Liturgia", description: "Velas e hóstias", method: "Dinheiro" });
    if (d2 <= today) expenses.push({ id: `x${comp}2`, spent_on: d2, amount: 120 + (back % 3) * 45, category: back % 2 ? "Limpeza" : "Manutenção", description: back % 2 ? "Produtos de limpeza" : "Troca de lâmpadas", method: "Dinheiro" });
  }
  return { entries, expenses };
}

export default function OfferingsCash({ db, session, demo, readOnly, notify, admin }) {
  const today = dateKey(new Date());
  const current = today.slice(0, 7);
  const [comp, setComp] = useState(current);
  const [data, setData] = useState(null);
  const [modal, setModal] = useState(null); // "in" | "out" | "report"
  const [form, setForm] = useState(null);
  const [busy, setBusy] = useState(false);
  const [hover, setHover] = useState(null);
  const saving = useRef(false);
  const requestId = useRef(null);

  async function load() {
    if (isLocalReal) return setData({ entries: realCopy().payments.filter((p) => p.kind !== "Dízimo"), expenses: [] });
    if (demo || !db) return setData(demoCash());
    const [e, x] = await Promise.all([
      fetchAll(db, "contributions", "id,kind,amount,status,method,paid_on,note,parishioner_id,user_id", "id", 1000, (q) => q.neq("kind", "Dízimo")),
      fetchAll(db, "cash_expenses"),
    ]);
    if (e.error || x.error) return setData("erro");
    setData({ entries: e.data.filter((p) => p.kind !== "Dízimo"), expenses: x.data });
  }
  useEffect(() => {
    load();
    if (demo || !db) return;
    return subscribeLive(db, ["contributions", "cash_expenses"], load);
  }, [db, demo]);

  const m = useMemo(() => (data && data !== "erro" ? cashMonth(data.entries, data.expenses, comp) : null), [data, comp]);
  const year = useMemo(() => (data && data !== "erro" ? cashYear(data.entries, data.expenses, current) : []), [data, current]);
  const cats = useMemo(() => (data && data !== "erro" ? byCategory(data.expenses, comp) : []), [data, comp]);
  const list = useMemo(() => (data && data !== "erro" ? movements(data.entries, data.expenses, comp) : []), [data, comp]);
  const waiting = data && data !== "erro" ? data.entries.filter((p) => p.status === "Pendente" && p.paid_on.slice(0, 7) === comp) : [];

  const guard = () => {
    if (readOnly) { notify("Modo análise: somente visualização, nada foi gravado."); return false; }
    if (demo) { notify("Demonstração: ative o banco online para registrar dados reais."); return false; }
    return true;
  };
  const openForm = (type) => {
    requestId.current = crypto.randomUUID();
    setForm({ value: "", date: comp === current ? today : `${comp}-01`, what: type === "in" ? "Missa" : "Liturgia", note: "", method: "Dinheiro" });
    setModal(type);
  };

  async function save() {
    if (saving.current || !form) return;
    const amount = moneyNumber(form.value);
    if (!(amount > 0)) return notify("Digite o valor.");
    if (!form.date || form.date > today) return notify("Confira a data (não pode ser futura).");
    if (modal === "out" && form.note.trim().length < 2) return notify("Escreva com o que foi a despesa.");
    if (!guard()) return;
    saving.current = true;
    setBusy(true);
    try {
    const uid = session.user.id;
    const res = modal === "in"
      ? await insertOnce(db, "contributions", {
          id: requestId.current, kind: "Oferta", amount, paid_on: form.date, competence: form.date.slice(0, 7),
          parishioner_id: null, user_id: uid, method: form.method, status: "Confirmado",
          note: `${form.what} · ${form.note.trim() || "coleta"}`.slice(0, 120),
        })
      : await insertOnce(db, "cash_expenses", {
          id: requestId.current, spent_on: form.date, amount, category: form.what, description: form.note.trim().slice(0, 160), method: form.method, created_by: uid,
        });
    setBusy(false);
    if (res.error) return notify("Não foi possível lançar: " + res.error.message);
    notify(`${modal === "in" ? "Entrada" : "Despesa"} de ${money(amount)} lançada.`);
    setModal(null);
    load();
    } catch (e) { notify("Não foi possível confirmar o envio. Tente novamente nesta janela: " + e.message); }
    finally { saving.current = false; setBusy(false); }
  }

  const canRemove = (x) => !readOnly && !demo && (admin || x.row.user_id === session?.user?.id || x.row.created_by === session?.user?.id) && !(x.type === "in" && x.row.parishioner_id);
  async function remove(x) {
    if (!guard()) return;
    if (!(await askConfirm({ title: "Excluir lançamento?", text: `${x.title} · ${money(x.amount)} · ${br(x.date)}`, ok: "Excluir" }))) return;
    const { data: gone, error } = await db.from(x.type === "in" ? "contributions" : "cash_expenses").delete().eq("id", x.id).select("id");
    if (error || !gone?.length) return notify("Não foi possível excluir. Só quem lançou (ou o Administrador) pode excluir.");
    notify("Lançamento excluído.");
    load();
  }

  function print() {
    const w = window.open("", "_blank");
    if (!w) return notify("Permita abrir janelas para gerar o relatório.");
    w.document.write(`<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>Caixa das ofertas ${esc(monthLabel(comp))}</title>
<style>body{font-family:Arial,sans-serif;color:#152038;max-width:860px;margin:28px auto;padding:0 20px}h1{font-size:19px;margin:0}h2{font-size:15px;margin:18px 0 6px}
p{color:#5b6478;margin:4px 0 14px}table{width:100%;border-collapse:collapse;font-size:12.5px}th,td{padding:6px;border-bottom:1px solid #e6eaf2;text-align:left}
th{background:#f3f6fb}.v{text-align:right;white-space:nowrap}.s{max-width:420px;font-size:14px}.neg{color:#b91c1c}.sign{display:flex;gap:40px;margin-top:56px}
.sign div{flex:1;border-top:1px solid #152038;text-align:center;padding-top:6px;font-size:12px}button{margin:20px 0;padding:12px 20px}@media print{button{display:none}}</style></head><body>
<h1>Capela Nossa Senhora Aparecida · Bairro União · Palotina</h1>
<p><b>Caixa das ofertas · ${esc(monthLabel(comp))}</b> · ofertas e contribuições (o dízimo não entra)</p>
<table class="s"><tr><td>Saldo anterior</td><td class="v">${money(m.opening)}</td></tr><tr><td>Entradas</td><td class="v">${money(m.income)}</td></tr>
<tr><td>Despesas</td><td class="v neg">− ${money(m.out)}</td></tr><tr><td><b>Saldo em caixa</b></td><td class="v"><b>${money(m.balance)}</b></td></tr></table>
${cats.length ? `<h2>Despesas por categoria</h2><table>${cats.map((x) => `<tr><td>${esc(x.category)}</td><td class="v">${money(x.total)}</td></tr>`).join("")}</table>` : ""}
<h2>Movimentos do mês</h2><table><thead><tr><th>Data</th><th>Descrição</th><th>Categoria</th><th class="v">Entrada</th><th class="v">Despesa</th></tr></thead><tbody>
${list.slice().reverse().map((x) => `<tr><td>${br(x.date)}</td><td>${esc(x.title)}</td><td>${esc(x.sub)}</td><td class="v">${x.type === "in" ? money(x.amount) : ""}</td><td class="v neg">${x.type === "out" ? money(x.amount) : ""}</td></tr>`).join("")}
</tbody></table><div class="sign"><div>Tesouraria de ofertas</div><div>Conselho / Coordenação</div></div>
<p>Emitido em ${new Date().toLocaleString("pt-BR")}.</p><button onclick="print()">Imprimir ou salvar em PDF</button></body></html>`);
    w.document.close();
  }
  function csv() {
    const blob = new Blob(["﻿" + cashCsv(list, { label: monthLabel(comp), m })], { type: "text/csv;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `caixa-ofertas-${comp}.csv`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  }

  const heading = (
    <section className="page-heading">
      <div>
        <h1>Caixa das ofertas<span className="greeting-dot">.</span></h1>
        <p>O que entra das celebrações e o que sai em despesas da capela.</p>
      </div>
    </section>
  );
  if (data === "erro") return <div className="cx tm">{heading}<p className="white-card">Não foi possível carregar o caixa. Confira a internet e abra de novo.</p></div>;
  if (!m) return <div className="cx tm">{heading}<p className="muted">Carregando…</p></div>;

  const top = Math.max(1, ...year.flatMap((y) => [y.income, y.out]));
  const catMax = Math.max(1, ...cats.map((x) => x.total));

  return (
    <div className="cx tm">
      {heading}
      <div className="tm-head">
        <div className="month-switch">
          <button className="icon-btn" onClick={() => setComp(shiftMonth(comp, -1))} aria-label="Mês anterior"><ChevronLeft size={20} /></button>
          <b>{monthLabel(comp)}</b>
          <button className="icon-btn" onClick={() => setComp(shiftMonth(comp, 1))} disabled={comp >= current} aria-label="Próximo mês"><ChevronRight size={20} /></button>
        </div>
        <div className="tm-actions">
          <button className="secondary" onClick={() => setModal("report")}><FileText size={17} /> Relatório</button>
          <button className="cx-btn out" onClick={() => openForm("out")}><ArrowUpCircle size={18} /> Despesa</button>
          <button className="cx-btn in" onClick={() => openForm("in")}><ArrowDownCircle size={18} /> Entrada</button>
        </div>
      </div>

      <section className="tm-kpis cx-kpis" aria-label="Resumo do caixa">
        <div className="tm-main">
          <small><Wallet size={14} /> Saldo em caixa</small>
          <b>{money(m.balance)}</b>
          <p className="tm-extra">Saldo anterior {money(m.opening)} + entradas − despesas de {monthLabel(comp)}</p>
        </div>
        <div className="tm-kpi"><small><ArrowDownCircle size={15} /> Entradas</small><b className="cx-in">{money(m.income)}</b><span>Dinheiro {money(m.incomeCash)} · Pix {money(m.incomePix)}</span></div>
        <div className="tm-kpi"><small><ArrowUpCircle size={15} /> Despesas</small><b className="cx-out">{money(m.out)}</b><span>{cats.length ? `maior: ${cats[0].category}` : "nenhuma no mês"}</span></div>
        <div className="tm-kpi"><small>Resultado do mês</small><b className={m.result < 0 ? "cx-out" : "cx-in"}>{m.result < 0 ? "− " : ""}{money(Math.abs(m.result))}</b><span>{m.result < 0 ? "gastou mais do que entrou" : "sobrou no mês"}</span></div>
      </section>
      {waiting.length > 0 && (
        <p className="tm-alert">{waiting.length} oferta(s) via Pix aguardando conferência ({money(waiting.reduce((s, p) => s + Number(p.amount), 0))}). Entram no caixa depois de confirmadas.</p>
      )}

      <div className="cx-grid">
        <section className="white-card">
          <div className="dash-chart-head">
            <h2>Últimos 12 meses</h2>
            <div className="legend"><span><i className="sw cx-sw-in" /> Entradas</span><span><i className="sw cx-sw-out" /> Despesas</span></div>
          </div>
          <div className="cx-chart" onMouseLeave={() => setHover(null)}>
            {year.map((y, i) => (
              <button type="button" key={y.comp} className={(hover === i ? "on " : "") + (y.comp === comp ? "sel" : "")}
                onMouseEnter={() => setHover(i)} onFocus={() => setHover(i)} onClick={() => setComp(y.comp)}
                aria-label={`${monthLabel(y.comp)}: entradas ${money(y.income)}, despesas ${money(y.out)}`}>
                <span className="cx-bars">
                  <i className="in" style={{ height: (y.income / top) * 100 + "%" }} />
                  <i className="out" style={{ height: (y.out / top) * 100 + "%" }} />
                </span>
                <small>{monthLabel(y.comp).slice(0, 3)}</small>
              </button>
            ))}
            {hover != null && (
              <div className={"dh-tip" + (hover > 8 ? " right" : hover < 3 ? " left" : "")} style={{ left: ((hover + 0.5) / 12) * 100 + "%" }}>
                <b>{monthLabel(year[hover].comp)}</b>
                <span>Entradas {money(year[hover].income)}</span>
                <span>Despesas {money(year[hover].out)}</span>
              </div>
            )}
          </div>
          <p className="muted cx-top">Maior mês: {short(top)} · toque num mês para abrir.</p>
        </section>

        <section className="white-card">
          <h2>Despesas por categoria</h2>
          {!cats.length && <p className="muted">Nenhuma despesa em {monthLabel(comp)}.</p>}
          {cats.map((x) => (
            <div className="cx-cat" key={x.category}>
              <span>{x.category}</span><i><em style={{ width: (x.total / catMax) * 100 + "%" }} /></i><b>{money(x.total)}</b>
            </div>
          ))}
        </section>
      </div>

      <section className="white-card">
        <h2>Movimentos de {monthLabel(comp)}</h2>
        {!list.length && <p className="muted">Nada lançado neste mês. Use “Entrada” para a coleta da celebração e “Despesa” para o que foi pago.</p>}
        <div className="cx-list">
          {list.map((x) => (
            <div className={"cx-row " + x.type} key={x.type + x.id}>
              <span className="cx-ico">{x.type === "in" ? <ArrowDownCircle size={18} /> : <ArrowUpCircle size={18} />}</span>
              <span className="cx-what"><b>{x.title}</b><small>{br(x.date)} · {x.sub} · {x.method === "Pix" ? "Pix" : "dinheiro"}</small></span>
              <b className="cx-val">{x.type === "in" ? "+ " : "− "}{money(x.amount)}</b>
              {canRemove(x) ? (
                <button className="icon-btn" aria-label={"Excluir " + x.title} onClick={() => remove(x)}><Trash2 size={16} /></button>
              ) : <span className="cx-gap" />}
            </div>
          ))}
        </div>
      </section>

      {modal && (
        <div className="modal-backdrop" onClick={() => !busy && setModal(null)}>
          <section className="modal tm-modal cx-modal" role="dialog" aria-modal="true" aria-label="Caixa" onClick={(e) => e.stopPropagation()}>
            {modal === "report" ? (
              <div className="tm-report">
                <h2><FileText size={20} /> Caixa das ofertas · {monthLabel(comp)}</h2>
                <p className="muted">Saldo anterior, entradas, despesas por categoria e todos os movimentos do mês.</p>
                <button className="primary full big" onClick={print}><Printer size={18} /> Imprimir ou salvar PDF</button>
                <button className="secondary full big" onClick={csv}><FileSpreadsheet size={18} /> Baixar Excel</button>
              </div>
            ) : (
              <div className="tm-collect">
                <h2>{modal === "in" ? "Entrada de oferta" : "Despesa paga com as ofertas"}</h2>
                <label>Valor<MoneyInput autoFocus value={form.value} onChange={(value) => setForm((f) => ({ ...f, value }))} onKeyDown={(e) => e.key === "Enter" && save()} /></label>
                <label>Data<DateInput required value={form.date} max={today} onChange={(d) => setForm((f) => ({ ...f, date: d }))} /></label>
                <div className="cx-field">
                  <span>{modal === "in" ? "Celebração" : "Categoria"}</span>
                  <div className="cx-chips">
                    {(modal === "in" ? CELEBRATIONS : EXPENSE_CATEGORIES).map((w) => (
                      <button type="button" key={w} className={form.what === w ? "selected" : ""} aria-pressed={form.what === w} onClick={() => setForm((f) => ({ ...f, what: w }))}>{w}</button>
                    ))}
                  </div>
                </div>
                <label>{modal === "in" ? "Descrição (opcional)" : "Com o que foi"}<input value={form.note} maxLength={modal === "in" ? 80 : 160} placeholder={modal === "in" ? "Ex.: coleta das 19h" : "Ex.: velas e flores para o altar"} onChange={(e) => setForm((f) => ({ ...f, note: e.target.value }))} /></label>
                <div className="cx-field">
                  <span>Forma</span>
                  <div className="cx-two">
                    {[["Dinheiro", Banknote], ["Pix", Landmark]].map(([k, I]) => (
                      <button type="button" key={k} className={form.method === k ? "selected" : ""} aria-pressed={form.method === k} onClick={() => setForm((f) => ({ ...f, method: k }))}><I size={18} /> {k}</button>
                    ))}
                  </div>
                </div>
                <button className={"primary full big cx-save " + modal} disabled={busy || !moneyNumber(form.value)} onClick={save}>
                  {modal === "in" ? <ArrowDownCircle size={18} /> : <ArrowUpCircle size={18} />} {busy ? "Lançando…" : modal === "in" ? "Lançar entrada" : "Lançar despesa"}
                </button>
              </div>
            )}
            <button className="secondary full" disabled={busy} onClick={() => setModal(null)}>Voltar</button>
          </section>
        </div>
      )}
    </div>
  );
}
