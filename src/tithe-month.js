import { dateKey, parseDay } from "./domain.js";

// Regras do fechamento mensal (as mesmas da migração 019).
export const shiftMonth = (comp, n) => {
  const [y, m] = comp.split("-").map(Number);
  return dateKey(new Date(y, m - 1 + n, 1, 12)).slice(0, 7);
};

// Fins de semana do mês. Juntos cobrem todos os dias: os dias úteis antes contam
// para o fim de semana seguinte; a sobra no final do mês, para o último.
export function weekends(comp) {
  const [y, m] = comp.split("-").map(Number);
  const last = new Date(y, m, 0, 12).getDate();
  const day = (d) => `${comp}-${String(d).padStart(2, "0")}`;
  const list = [];
  let from = 1;
  let days = [];
  for (let d = 1; d <= last; d++) {
    const w = parseDay(day(d)).getDay();
    if (w === 6 || w === 0) days.push(d);
    if (w === 0 || d === last) {
      if (days.length) {
        list.push({ key: day(from), from: day(from), to: day(d), days: days.map(day), label: days.join("–") });
        from = d + 1;
      } else list[list.length - 1].to = day(last);
      days = [];
    }
  }
  return list;
}

export const weekendOf = (list, day) => list.find((w) => day >= w.from && day <= w.to);

// Data sugerida: o último dia de celebração que já passou; antes dela, hoje.
// null = fim de semana que ainda não começou.
export function launchDate(w, today) {
  const past = w.days.filter((d) => d <= today);
  return past.length ? past[past.length - 1] : today < w.from ? null : today;
}

export function cashMonth(paidOn, closed) {
  let m = paidOn.slice(0, 7);
  while (closed.has(m)) m = shiftMonth(m, 1);
  return m;
}

// Dízimos que pertencem ao mês: os do fechamento, ou os que entrariam nele.
export function monthRows(payments, closings, items, comp) {
  const closing = closings.find((c) => c.competence === comp);
  const closingOf = new Map(items.map((i) => [i.contribution_id, i.closing_id]));
  const closed = new Set(closings.map((c) => c.competence));
  return payments.filter((p) => {
    if (p.kind !== "Dízimo") return false;
    const id = closingOf.get(p.id);
    if (closing) return id === closing.id;
    return !id && cashMonth(p.paid_on, closed) === comp;
  });
}
export function reportRows(payments, closings, items, prefix) {
  const comps = prefix.length === 7 ? [prefix] : Array.from({ length: 12 }, (_, i) => `${prefix}-${String(i + 1).padStart(2, "0")}`);
  return [...comps.flatMap((comp) => monthRows(payments, closings, items, comp)), ...payments.filter((p) => p.kind !== "Dízimo" && p.paid_on.startsWith(prefix))];
}

const linkedIndexes = new WeakMap();
export function giverOf(p, people) {
  if (p.parishioner_id) return p.parishioner_id;
  if (!linkedIndexes.has(people)) linkedIndexes.set(people, new Map(people.filter((x) => x.linked_user_id).map((x) => [x.linked_user_id, x.id])));
  return linkedIndexes.get(people).get(p.user_id) || p.user_id;
}

// Soma em centavos para não acumular erro de arredondamento.
const cents = (rows) => rows.reduce((s, p) => s + Math.round(Number(p.amount) * 100), 0);
export function summary(rows, people, percent = 60) {
  const ok = rows.filter((p) => p.status === "Confirmado");
  const total = cents(ok);
  const cash = cents(ok.filter((p) => p.method === "Dinheiro"));
  const parish = Math.round((total * Number(percent)) / 100 + 1e-9);
  return {
    total: total / 100,
    cash: cash / 100,
    pix: (total - cash) / 100,
    parish: parish / 100,
    chapel: (total - parish) / 100,
    givers: new Set(ok.map((p) => giverOf(p, people))).size,
  };
}

// "1.250,50", "50" ou "50.5" -> número.
export function parseValue(v) {
  const s = String(v).trim();
  if (s.includes(",")) return Number(s.replace(/\./g, "").replace(",", ".")) || 0;
  return Number(/^\d{1,3}(\.\d{3})+$/.test(s) ? s.replace(/\./g, "") : s) || 0;
}
