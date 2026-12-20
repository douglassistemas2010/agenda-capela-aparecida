import { dateKey, parseDay } from "./domain.js";
import { cashMonth, monthRows, shiftMonth, summary, weekends } from "./tithe-month.js";
import { activity, coveredUntil, indexPayments, lastTithe, mobile, monthsAgo } from "./parishioner-life.js";

// Meses a fechar no "Para fazer" (19/12/2026): até 2, um cartão para cada; de 3 em diante, um só,
// que abre o mais antigo. A lista não empurra mais os números do mês para baixo.
export function closingTasks(openMonths) {
  if (openMonths.length < 3) return openMonths.map((m) => ({ comp: m.comp, total: m.total, count: 1 }));
  const cents = openMonths.reduce((s, m) => s + Math.round(m.total * 100), 0);
  return [{ comp: openMonths[0].comp, total: cents / 100, count: openMonths.length }];
}

// Meta x devolvido do mês (20/12/2026): mesma porcentagem do Financeiro e do app (arredonda para baixo,
// para nunca dizer 100% antes da hora). Sem meta cadastrada = null.
export function goalStatus(total, goal) {
  const t = Math.round(Number(total || 0) * 100), g = Math.round(Number(goal || 0) * 100);
  if (g <= 0) return null;
  const pct = Math.floor((t / g) * 100);
  return { goal: g / 100, pct, pctText: t > 0 && pct < 1 ? "menos de 1%" : pct + "%", left: Math.max(0, g - t) / 100, reached: t >= g, bar: t > 0 ? Math.min(100, Math.max(1.5, (t / g) * 100)) : 0 };
}

// Números do painel: as MESMAS regras do Financeiro (dia do recebimento, 60/40,
// fechamento) e do cadastro (Ativo, Anual, Sem devolver, celular).
export function dashboard({ payments, people, closings, items, percent, today }) {
  const current = today.slice(0, 7);
  const months = Array.from({ length: 12 }, (_, i) => {
    const comp = shiftMonth(current, i - 11);
    const closing = closings.find((c) => c.competence === comp);
    const s = summary(monthRows(payments, closings, items, comp), people, closing ? Number(closing.parish_percent) : percent);
    const other = summary(payments.filter((p) => p.kind !== "Dízimo" && p.paid_on.slice(0, 7) === comp), people).total;
    return { comp, ...s, other, all: Math.round((s.total + other) * 100) / 100, closed: !!closing };
  });
  const now = months[11];
  const rows = monthRows(payments, closings, items, current);
  const closed = new Set(closings.map((c) => c.competence));
  const done = new Set(items.map((i) => i.contribution_id));
  // Meses anteriores com dízimo confirmado ainda não levado à matriz.
  const open = {};
  payments.forEach((p) => {
    if (p.kind !== "Dízimo" || p.status !== "Confirmado" || done.has(p.id)) return;
    const m = cashMonth(p.paid_on, closed);
    if (m < current) open[m] = (open[m] || 0) + Math.round(Number(p.amount) * 100);
  });
  const waiting = payments.filter((p) => p.status === "Pendente");
  const indexed = indexPayments(payments);
  const inUse = people.filter((p) => p.active !== false).map((p) => ({ p, act: activity(p, indexed, today), last: lastTithe(p, indexed), until: coveredUntil(p, indexed, today), cel: mobile(p) }));
  const limit = monthsAgo(today, 2);
  const week = Array.from({ length: 7 }, (_, i) => {
    const d = parseDay(today);
    d.setDate(d.getDate() + i);
    return dateKey(d).slice(5);
  });
  return {
    months,
    now,
    // missed = o fim de semana já passou e ninguém lançou nada. O de hoje (sábado ou domingo) ainda não conta.
    weeks: weekends(current).map((w) => {
      const total = summary(rows.filter((p) => p.paid_on >= w.from && p.paid_on <= w.to), people).total;
      const waiting = payments.some((p) => p.kind === "Dízimo" && p.status === "Pendente" && p.paid_on >= w.from && p.paid_on <= w.to);
      return { ...w, total, missed: total === 0 && !waiting && w.days[w.days.length - 1] < today };
    }),
    openMonths: Object.entries(open).sort().map(([comp, c]) => ({ comp, total: c / 100 })),
    waiting: { count: waiting.length, total: waiting.reduce((s, p) => s + Math.round(Number(p.amount) * 100), 0) / 100 },
    people: {
      total: inUse.length,
      ativo: inUse.filter((x) => x.act === "ativo").length,
      anual: inUse.filter((x) => x.act === "anual").length,
      parado: inUse.filter((x) => x.act === "parado").length,
      cel: inUse.filter((x) => x.cel).length,
    },
    // Ainda ativos, mas há mais de 2 meses sem devolver: hora de um contato.
    care: inUse.filter((x) => x.act === "ativo" && x.until < limit).sort((a, b) => a.last.localeCompare(b.last) || a.p.name.localeCompare(b.p.name, "pt-BR")),
    birthdays: inUse
      .filter((x) => x.p.birthday && week.includes(x.p.birthday.slice(5, 10)))
      .sort((a, b) => week.indexOf(a.p.birthday.slice(5, 10)) - week.indexOf(b.p.birthday.slice(5, 10))),
  };
}
