import React, { useEffect, useMemo, useState } from "react";
import { ChevronLeft, ChevronRight, FileSpreadsheet, Printer, History } from "lucide-react";
import { methodLabel } from "./payment-source";
import { reportRows, giverOf } from "./tithe-month";
import { csvCell } from "./csv";
import { canOfferings, visibleAudit } from "./roles";

// Relatórios para Conselho e Cúria (Adm e Pastoral): mês ou ano, por tipo e
// forma (Dinheiro/Pix), dizimistas que devolveram, Excel (CSV) e impressão/PDF.
// Também mostra o histórico de alterações (audit_log, migração 018).
const money = (n) =>
  Number(n || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const MONTHS = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
const ALL_KINDS = ["Dízimo", "Oferta", "Contribuição"];
const METHODS = ["Dinheiro", "Pix"];
const esc = (t) => String(t ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

export default function Reports({ role, db, demo, payments, people, closings = [], items = [], notify }) {
  const KINDS = canOfferings(role) ? ALL_KINDS : ["Dízimo"];
  const now = new Date();
  const [mode, setMode] = useState("Mês");
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [audit, setAudit] = useState([]);
  useEffect(() => {
    if (demo || !db) return;
    db.from("audit_log").select("*").order("at", { ascending: false }).limit(60)
      .then(({ data, error }) => !error && setAudit(visibleAudit(role, data || [])));
  }, [db, demo, role, payments.length]);

  const prefix = mode === "Mês" ? `${year}-${String(month).padStart(2, "0")}` : String(year);
  const label = mode === "Mês" ? `${MONTHS[month - 1]}/${year}` : String(year);
  const periodRows = useMemo(() => reportRows(payments, closings, items, prefix), [payments, closings, items, prefix]);
  const rows = periodRows.filter((p) => p.status === "Confirmado");
  const pending = periodRows.filter((p) => p.status === "Pendente");
  const sum = (f) => rows.filter(f).reduce((s, p) => s + Math.round(Number(p.amount) * 100), 0) / 100;
  const byId = Object.fromEntries(people.map((p) => [p.id, p]));
  const perPerson = Object.values(
    rows
      .filter((p) => p.kind === "Dízimo")
      .reduce((acc, p) => {
        const k = giverOf(p, people);
        acc[k] ||= { person: byId[k], total: 0, count: 0 };
        acc[k].total += Number(p.amount);
        acc[k].count++;
        return acc;
      }, {}),
  ).sort((a, b) => (a.person?.name || "").localeCompare(b.person?.name || "", "pt-BR"));

  function move(n) {
    if (mode === "Ano") return setYear((y) => y + n);
    let m = month + n, y = year;
    if (m < 1) { m = 12; y--; }
    if (m > 12) { m = 1; y++; }
    setMonth(m);
    setYear(y);
  }

  function csv() {
    const head = ["Data", "Competência", "Tipo", "Forma", "Valor", "Nº envelope", "Dizimista", "Observação", "Situação"];
    const lines = periodRows.slice()
      .sort((a, b) => a.paid_on.localeCompare(b.paid_on))
      .map((p) => [
        p.paid_on.split("-").reverse().join("/"),
        p.competence,
        p.kind,
        methodLabel(p.method),
        Number(p.amount).toFixed(2).replace(".", ","),
        byId[giverOf(p, people)]?.external_code || "",
        byId[giverOf(p, people)]?.name || "Sem nome",
        p.note || "",
        p.status,
      ]);
    const text = [head, ...lines].map((l) => l.map(csvCell).join(";")).join("\r\n");
    const blob = new Blob(["﻿" + text], { type: "text/csv;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `capela-devolucoes-${prefix}.csv`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  }

  function print() {
    const w = window.open("", "_blank");
    if (!w) return notify("Permita abrir janelas para gerar o relatório.");
    const cell = (k, m) => money(sum((p) => p.kind === k && (p.method || "Pix") === m));
    w.document.write(`<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>Relatório ${esc(label)}</title>
<style>body{font-family:Arial,sans-serif;color:#152038;max-width:820px;margin:28px auto;padding:0 20px}
h1{font-size:20px;margin:0}h2{font-size:15px;margin:22px 0 8px}p.s{color:#76819a;margin:4px 0 18px}
table{width:100%;border-collapse:collapse;font-size:13px}th,td{padding:7px;border-bottom:1px solid #e6eaf2;text-align:left}
.v{text-align:right}tfoot td{font-weight:bold;border-top:2px solid #0f2958}button{margin:20px 0;padding:12px 20px;font-size:15px}
@media print{button{display:none}}</style></head><body>
<h1>Capela Nossa Senhora Aparecida — Bairro União · Palotina</h1>
<p class="s">${KINDS.length > 1 ? "Relatório de devoluções e ofertas" : "Relatório de devoluções do dízimo"} · ${esc(label)} · valores confirmados</p>
<table><thead><tr><th>Tipo</th>${METHODS.map((m) => `<th class="v">${methodLabel(m)}</th>`).join("")}<th class="v">Total</th></tr></thead><tbody>
${KINDS.map((k) => `<tr><td>${k}</td>${METHODS.map((m) => `<td class="v">${cell(k, m)}</td>`).join("")}<td class="v">${money(sum((p) => p.kind === k))}</td></tr>`).join("")}
</tbody><tfoot><tr><td>Total</td>${METHODS.map((m) => `<td class="v">${money(sum((p) => (p.method || "Pix") === m))}</td>`).join("")}<td class="v">${money(sum(() => true))}</td></tr></tfoot></table>
<p class="s">${perPerson.length} dizimista(s) devolveram o dízimo. ${pending.length} lançamento(s) aguardando conferência (${money(pending.reduce((s, p) => s + Number(p.amount), 0))}).</p>
<h2>Devolução do dízimo por dizimista</h2>
<table><thead><tr><th>Nº</th><th>Dizimista</th><th class="v">Lançamentos</th><th class="v">Total</th></tr></thead><tbody>
${perPerson.map((r) => `<tr><td>${esc(r.person?.external_code || "")}</td><td>${esc(r.person?.name || "—")}</td><td class="v">${r.count}</td><td class="v">${money(r.total)}</td></tr>`).join("")}
</tbody></table>
<p class="s">Emitido em ${new Date().toLocaleString("pt-BR")}.</p>
<button onclick="print()">Imprimir ou salvar em PDF</button></body></html>`);
    w.document.close();
  }

  return (
    <div className="reports">
      <section className="white-card">
        <div className="rep-head">
          <div className="segmented">
            {["Mês", "Ano"].map((m) => (
              <button key={m} className={mode === m ? "selected" : ""} onClick={() => setMode(m)}>{m}</button>
            ))}
          </div>
          <div className="month-switch">
            <button className="icon-btn" onClick={() => move(-1)} aria-label="Anterior"><ChevronLeft size={20} /></button>
            <b>{label}</b>
            <button className="icon-btn" onClick={() => move(1)} aria-label="Próximo"><ChevronRight size={20} /></button>
          </div>
          <div className="heading-actions">
            <button className="secondary" onClick={csv}><FileSpreadsheet size={17} /> Baixar Excel</button>
            <button className="primary" onClick={print}><Printer size={17} /> Imprimir / PDF</button>
          </div>
        </div>
        <div className="table-scroll">
          <table className="dash-table">
            <thead>
              <tr><th>Tipo</th>{METHODS.map((m) => <th key={m}>{methodLabel(m)}</th>)}<th>Total</th></tr>
            </thead>
            <tbody>
              {KINDS.map((k) => (
                <tr key={k}>
                  <td>{k}</td>
                  {METHODS.map((m) => <td key={m}>{money(sum((p) => p.kind === k && (p.method || "Pix") === m))}</td>)}
                  <td><b>{money(sum((p) => p.kind === k))}</b></td>
                </tr>
              ))}
              {KINDS.length > 1 && <tr className="rep-total">
                <td>Total</td>
                {METHODS.map((m) => <td key={m}>{money(sum((p) => (p.method || "Pix") === m))}</td>)}
                <td><b>{money(sum(() => true))}</b></td>
              </tr>}
            </tbody>
          </table>
        </div>
        <p className="muted">
          {perPerson.length} dizimista{perPerson.length === 1 ? "" : "s"} devolveram o dízimo em {label}.{" "}
          {pending.length > 0 && `${pending.length} lançamento(s) aguardando conferência (${money(pending.reduce((s, p) => s + Number(p.amount), 0))}).`}
        </p>
      </section>
      <section className="white-card">
        <h2 className="rep-h2"><History size={18} /> Últimas alterações</h2>
        {audit.map((a) => (
          <div className="audit-row" key={a.id}>
            <small>{new Date(a.at).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" })}</small>
            <span>
              <b>{a.user_name}</b> {a.action}{" "}
              {a.person_id && byId[a.person_id] ? <em>{byId[a.person_id].name}</em> : a.entity === "contribuicao" ? <em>sem nome</em> : null}
              <small> · {a.summary}</small>
            </span>
          </div>
        ))}
        {!audit.length && <p className="muted">{demo ? "Na demonstração não há histórico." : "Nenhuma alteração registrada ainda."}</p>}
      </section>
    </div>
  );
}
