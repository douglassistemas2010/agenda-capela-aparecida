import { dateKey, parseDay } from "./domain.js";

// Regras do fechamento mensal (as mesmas da migração 019).
export const shiftMonth = (comp, n) => {
  const [y, m] = comp.split("-").map(Number);
  return dateKey(new Date(y, m - 1 + n, 1, 12)).slice(0, 7);
};

// Lançamento rápido: só o mês atual vem marcado, e só se ainda estiver aberto. Nunca um mês
// antigo por conta própria: quem lança escolhe (19/12/2026).
export const startMonths = (current, statusOf) => (statusOf(current) === "aberto" ? [current] : []);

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

// Fim de semana que já passou sem nada lançado (nem a conferir). O de hoje ainda não conta.
export function weekMissed(w, rows, payments, today) {
  const inside = (p) => p.paid_on >= w.from && p.paid_on <= w.to;
  return w.days[w.days.length - 1] < today
    && !rows.some((p) => p.status === "Confirmado" && inside(p))
    && !payments.some((p) => p.kind === "Dízimo" && p.status === "Pendente" && inside(p));
}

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

// Um lançamento para vários meses (12/12/2026). each=false: o valor é o total e divide pelos meses;
// a sobra de centavos vai para os primeiros, e a soma fecha sempre. each=true: o valor é de cada mês.
export function splitMonths(amount, months, each) {
  const list = [...new Set(months)].sort();
  const all = Math.round(Number(amount) * 100);
  if (!list.length || !(all > 0)) return [];
  if (each) return list.map((competence) => ({ competence, amount: all / 100 }));
  const base = Math.floor(all / list.length), left = all - base * list.length;
  if (!base) return [];
  return list.map((competence, i) => ({ competence, amount: (base + (i < left ? 1 : 0)) / 100 }));
}

// "outubro, novembro e dezembro de 2026"; 4 ou mais seguidos: "janeiro a dezembro de 2026".
const LONG = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
export function monthsText(months, short = false) {
  const list = [...new Set(months)].sort();
  const years = [...new Set(list.map((c) => c.slice(0, 4)))];
  const name = (c) => (short ? LONG[Number(c.slice(5)) - 1].slice(0, 3) : LONG[Number(c.slice(5)) - 1]);
  const join = (parts) => (parts.length < 2 ? parts.join("") : parts.slice(0, -1).join(", ") + " e " + parts.at(-1));
  return years.map((y) => {
    const mine = list.filter((c) => c.startsWith(y));
    const run = mine.length > 3 && mine.every((c, i) => !i || c === shiftMonth(mine[i - 1], 1));
    return (run ? name(mine[0]) + " a " + name(mine.at(-1)) : join(mine.map(name))) + (short ? "/" + y.slice(2) : " de " + y);
  }).join(short ? ", " : " e ");
}

// Lançamentos da mesma pessoa no mesmo dia, forma e situação aparecem juntos (ex.: ano todo).
export function groupLaunches(rows) {
  const groups = new Map();
  for (const p of rows) {
    const key = [p.paid_on, p.method, p.status, !!p._queued].join("|");
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(p);
  }
  return [...groups.values()].map((list) => ({
    rows: list.sort((a, b) => a.competence.localeCompare(b.competence)),
    first: list[0],
    amount: cents(list) / 100,
    months: [...new Set(list.map((p) => p.competence))].sort(),
  }));
}
