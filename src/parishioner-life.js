import { dateKey, parseDay } from "./domain.js";
import { waNumber } from "./whatsapp.js";
import { shiftMonth } from "./tithe-month.js";

// Situação de quem devolve, pela data da última devolução do dízimo (a mais recente
// entre o nosso controle e o relatório da matriz):
// ativo = últimos 3 meses; anual = últimos 12 meses; parado = mais de 1 ano ou nunca.
export const ACTIVITY = {
  ativo: { label: "Ativo", plural: "Ativos", hint: "devolveu nos últimos 3 meses" },
  anual: { label: "Anual", plural: "Anuais", hint: "devolveu no último ano" },
  parado: { label: "Sem devolver", plural: "Sem devolver", hint: "mais de 1 ano ou sem registro" },
};

// Mesmo dia n meses antes; se o mês for mais curto, o último dia dele.
export function monthsAgo(day, n) {
  const d = parseDay(day);
  const last = new Date(d.getFullYear(), d.getMonth() - n + 1, 0, 12).getDate();
  return dateKey(new Date(d.getFullYear(), d.getMonth() - n, Math.min(d.getDate(), last), 12));
}

// Lançamentos do cadastro e os feitos pela conta do app ligada a ele.
export function indexPayments(payments) {
  const byPerson = new Map(), byUser = new Map();
  for (const row of payments) {
    const map = row.parishioner_id ? byPerson : byUser;
    const id = row.parishioner_id || row.user_id;
    if (!map.has(id)) map.set(id, []);
    map.get(id).push(row);
  }
  return { byPerson, byUser };
}
export const paymentsOf = (person, payments) =>
  !Array.isArray(payments)
  ? [...(payments.byPerson.get(person.id) || []), ...(person.linked_user_id ? payments.byUser.get(person.linked_user_id) || [] : [])]
  : payments.filter(
    (p) =>
      p.parishioner_id === person.id ||
      (person.linked_user_id && !p.parishioner_id && p.user_id === person.linked_user_id),
  );

export function lastTithe(person, payments) {
  const app = paymentsOf(person, payments)
    .filter((p) => p.kind === "Dízimo" && p.status === "Confirmado")
    .reduce((m, p) => (p.paid_on > m ? p.paid_on : m), "");
  const legacy = person.legacy_last_contribution || "";
  return app > legacy ? app : legacy;
}

// Quem adiantou meses (ex.: o ano todo) está em dia até o último mês coberto, sem passar de hoje.
export function coveredUntil(person, payments, today) {
  const ahead = paymentsOf(person, payments)
    .filter((p) => p.kind === "Dízimo" && p.status === "Confirmado" && p.competence > p.paid_on.slice(0, 7))
    .reduce((m, p) => (p.competence > m ? p.competence : m), "");
  const last = lastTithe(person, payments);
  const until = ahead && (ahead >= today.slice(0, 7) ? today : ahead + "-28");
  return until > last ? until : last;
}

export function activity(person, payments, today) {
  const last = coveredUntil(person, payments, today);
  if (!last) return "parado";
  return last >= monthsAgo(today, 3) ? "ativo" : last >= monthsAgo(today, 12) ? "anual" : "parado";
}

// Celular de verdade: DDD + 9 dígitos começando em 9. Fixo ou sem DDD não conta.
export function mobile(person) {
  for (const raw of [person.phone, person.secondary_phone]) {
    const n = waNumber(raw);
    if (n && /^55[1-9][1-9]9\d{8}$/.test(n)) return n.slice(2);
  }
  return null;
}

export function formatPhone(raw) {
  const n = waNumber(raw)?.slice(2);
  if (!n) return String(raw || "");
  return `(${n.slice(0, 2)}) ${n.slice(2, -4)}-${n.slice(-4)}`;
}

// Número que veio sem DDD no PDF (guardado nas observações). Só para mostrar: não se deduz o DDD.
export const phoneHint = (person) =>
  /sem DDD confirmado:\s*([\d][\d\s.-]{6,12}\d)/.exec(person.notes || "")?.[1].trim() || null;

const cents = (rows) => rows.reduce((s, p) => s + Math.round(Number(p.amount) * 100), 0) / 100;

// Vida do dizimista: somente valores confirmados.
export function life(person, payments, today) {
  const mine = paymentsOf(person, payments).sort((a, b) => b.paid_on.localeCompare(a.paid_on));
  const ok = mine.filter((p) => p.status === "Confirmado");
  const current = today.slice(0, 7);
  const months = Array.from({ length: 12 }, (_, i) => {
    const comp = shiftMonth(current, i - 11);
    return { comp, total: cents(ok.filter((p) => p.kind === "Dízimo" && p.competence === comp)) };
  });
  const first = months[0].comp;
  const year = (kind) => cents(ok.filter((p) => p.kind === kind && p.competence >= first && p.competence <= current));
  const given = months.filter((m) => m.total > 0);
  return {
    mine,
    months,
    tithe: year("Dízimo"),
    offer: year("Oferta"),
    contrib: year("Contribuição"),
    total: cents(ok),
    since: ok.length ? ok[ok.length - 1].paid_on : null,
    givenMonths: given.length,
    average: given.length ? Math.round((given.reduce((s, m) => s + m.total, 0) / given.length) * 100) / 100 : 0,
    last: lastTithe(person, payments),
  };
}
