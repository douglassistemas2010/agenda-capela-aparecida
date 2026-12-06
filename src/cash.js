import { shiftMonth } from "./tithe-month.js";

// Caixa das ofertas (06/12/2026): Tesouraria de ofertas e Administrador.
// Entradas = ofertas e contribuições confirmadas (coletas das celebrações e Pix de ofertas).
// Saídas = despesas pagas com o dinheiro das ofertas. Dízimo NÃO entra aqui.
export const EXPENSE_CATEGORIES = [
  "Liturgia", "Limpeza", "Manutenção", "Água e luz", "Festas e eventos", "Material", "Caridade", "Outros",
];
export const CELEBRATIONS = ["Missa", "Culto", "Festa", "Evento", "Outra"];

const c = (v) => Math.round(Number(v || 0) * 100);
export const isIncome = (p) => p.kind !== "Dízimo" && p.status === "Confirmado";

// Tudo em centavos por dentro; devolve reais.
export function cashMonth(entries, expenses, comp) {
  const inc = entries.filter(isIncome);
  const before = (d) => d.slice(0, 7) < comp;
  const inside = (d) => d.slice(0, 7) === comp;
  const opening = inc.filter((p) => before(p.paid_on)).reduce((s, p) => s + c(p.amount), 0)
    - expenses.filter((e) => before(e.spent_on)).reduce((s, e) => s + c(e.amount), 0);
  const income = inc.filter((p) => inside(p.paid_on)).reduce((s, p) => s + c(p.amount), 0);
  const out = expenses.filter((e) => inside(e.spent_on)).reduce((s, e) => s + c(e.amount), 0);
  const cash = inc.filter((p) => inside(p.paid_on) && p.method === "Dinheiro").reduce((s, p) => s + c(p.amount), 0);
  return {
    opening: opening / 100,
    income: income / 100,
    incomeCash: cash / 100,
    incomePix: (income - cash) / 100,
    out: out / 100,
    result: (income - out) / 100,
    balance: (opening + income - out) / 100,
  };
}

export function cashYear(entries, expenses, current) {
  return Array.from({ length: 12 }, (_, i) => {
    const comp = shiftMonth(current, i - 11);
    const m = cashMonth(entries, expenses, comp);
    return { comp, income: m.income, out: m.out };
  });
}

export function byCategory(expenses, comp) {
  const m = {};
  expenses.filter((e) => e.spent_on.slice(0, 7) === comp).forEach((e) => { m[e.category] = (m[e.category] || 0) + c(e.amount); });
  return Object.entries(m).map(([category, v]) => ({ category, total: v / 100 })).sort((a, b) => b.total - a.total);
}

// Movimentos do mês (entradas e saídas juntas), mais recentes primeiro.
export function movements(entries, expenses, comp) {
  const ins = entries.filter((p) => isIncome(p) && p.paid_on.slice(0, 7) === comp).map((p) => ({
    id: p.id, type: "in", date: p.paid_on, amount: Number(p.amount), method: p.method,
    title: p.note || (p.parishioner_id ? `${p.kind} de dizimista (Pix)` : p.kind),
    sub: p.parishioner_id ? "pelo app" : p.kind === "Oferta" ? "oferta" : p.kind.toLowerCase(),
    row: p,
  }));
  const outs = expenses.filter((e) => e.spent_on.slice(0, 7) === comp).map((e) => ({
    id: e.id, type: "out", date: e.spent_on, amount: Number(e.amount), method: e.method,
    title: e.description, sub: e.category, row: e,
  }));
  return [...ins, ...outs].sort((a, b) => b.date.localeCompare(a.date) || (a.type === b.type ? 0 : a.type === "in" ? -1 : 1));
}

export function cashCsv(list, { label, m }) {
  const money = (n) => Number(n).toFixed(2).replace(".", ",");
  const rows = [
    ["Data", "Tipo", "Descrição", "Categoria", "Forma", "Valor"],
    ...list.slice().reverse().map((x) => [
      x.date.split("-").reverse().join("/"), x.type === "in" ? "Entrada" : "Despesa", x.title, x.sub,
      x.method === "Pix" ? "Pix" : "Dinheiro", (x.type === "in" ? "" : "-") + money(x.amount),
    ]),
    [],
    ["", "", `Saldo anterior · ${label}`, "", "", money(m.opening)],
    ["", "", "Entradas do mês", "", "", money(m.income)],
    ["", "", "Despesas do mês", "", "", "-" + money(m.out)],
    ["", "", "Saldo em caixa", "", "", money(m.balance)],
  ];
  return rows.map((l) => l.map((v) => `"${String(v ?? "").replace(/"/g, '""')}"`).join(";")).join("\r\n");
}
