import { giverOf, groupLaunches, monthsText } from "./tithe-month.js";
import { csvCell } from "./csv.js";

// Relatório "Dízimo · Fechamento do mês" (06/12/2026): para levar à matriz e lançar
// no sistema central. SÓ DÍZIMO: ofertas e contribuições ficam 100% na capela e não entram.
// rows = dízimos do mês (monthRows); entram só os confirmados.
const METHOD = { Dinheiro: "Balcão dízimo", Pix: "Pix bancário" };
const br = (d) => d.split("-").reverse().join("/");
const cents = (v) => Math.round(Number(v) * 100);

export function titheReport(rows, people) {
  const byId = Object.fromEntries(people.map((p) => [p.id, p]));
  const ok = rows.filter((p) => p.kind === "Dízimo" && p.status === "Confirmado");
  const groups = {};
  ok.forEach((p) => {
    const id = giverOf(p, people);
    const person = byId[id];
    const g = (groups[id] ||= { id, code: person?.external_code || "", name: person?.name || "Sem cadastro vinculado", items: [], rows: [], cash: 0, pix: 0 });
    g.rows.push(p);
    g.items.push({ date: p.paid_on, method: METHOD[p.method] || METHOD.Pix, amount: cents(p.amount) / 100 });
    g[p.method === "Dinheiro" ? "cash" : "pix"] += cents(p.amount);
  });
  const lines = Object.values(groups)
    .map(({ rows: mine, ...g }) => ({
      ...g,
      // Um recebimento pode valer por vários meses: aparece uma vez só, com os meses.
      receipts: groupLaunches(mine)
        .map((r) => ({ date: r.first.paid_on, method: METHOD[r.first.method] || METHOD.Pix, cash: r.first.method === "Dinheiro", amount: r.amount, months: r.months }))
        .sort((a, b) => a.date.localeCompare(b.date)),
      items: g.items.sort((a, b) => a.date.localeCompare(b.date)),
      cash: g.cash / 100,
      pix: g.pix / 100,
      total: (g.cash + g.pix) / 100,
    }))
    .sort((a, b) => (a.name === "Sem cadastro vinculado") - (b.name === "Sem cadastro vinculado") || a.name.localeCompare(b.name, "pt-BR"));
  return { lines, count: ok.length };
}

// Excel (CSV com ; para abrir direto no Excel brasileiro): uma linha por recebimento.
export function titheReportCsv(report, { label, total, parish, chapel, pct }) {
  const money = (n) => Number(n).toFixed(2).replace(".", ",");
  const head = ["Nº dizimista", "Dizimista", "Data", "Referente a", "Forma", "Valor"];
  const body = report.lines.flatMap((l) => l.receipts.map((i) => [l.code, l.name, br(i.date), monthsText(i.months, true), i.method, money(i.amount)]));
  const foot = [
    [],
    ["", `Total do dízimo · ${label}`, "", "", "", money(total)],
    ["", `Matriz (${pct}%)`, "", "", "", money(parish)],
    ["", `Capela (${100 - pct}%)`, "", "", "", money(chapel)],
    ["", `Dizimistas que devolveram: ${report.lines.length}`],
  ];
  return [head, ...body, ...foot]
    .map((l) => l.map(csvCell).join(";"))
    .join("\r\n");
}
