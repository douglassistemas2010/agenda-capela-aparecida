import { dateKey, parseDay } from "./domain.js";
export function weekendEvent(events, now = new Date()) {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-CA", {
      timeZone: "America/Sao_Paulo",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    })
      .formatToParts(now)
      .map((p) => [p.type, p.value]),
  );
  const today = `${parts.year}-${parts.month}-${parts.day}`,
    time = `${parts.hour}:${parts.minute}`;
  const event =
    events
      .filter(
        (e) =>
          ["Missa", "Culto da Palavra", "Celebração"].includes(e.type) &&
          e.status === "Confirmado" &&
          [0, 6].includes(parseDay(e.date).getDay()) &&
          (e.date > today ||
            (e.date === today && e.start_time.slice(0, 5) >= time)),
      )
      .sort((a, b) =>
        (a.date + a.start_time).localeCompare(b.date + b.start_time),
      )[0] || null;
  const start = event ? parseDay(event.date) : parseDay(today);
  if (event) {
    if (start.getDay() === 0) start.setDate(start.getDate() - 1);
  } else start.setDate(start.getDate() + ((6 - start.getDay() + 7) % 7 || 7));
  const end = new Date(start);
  end.setDate(end.getDate() + 1);
  return { event, from: dateKey(start), to: dateKey(end) };
}

// Celebrações do fim de semana para o topo do app do fiel (Missa e Celebração da Palavra).
// Sábado e domingo deste fim de semana; quando o último já terminou, o próximo.
// Os dados vêm do banco (community_celebrations): nada é inventado.
export const CELEBRATION_KINDS = ["Missa", "Culto da Palavra", "Celebração"];
export const kindLabel = (type) => (type === "Culto da Palavra" ? "Celebração da Palavra" : type);
const addDays = (day, n) => {
  const d = parseDay(day);
  d.setDate(d.getDate() + n);
  return dateKey(d);
};
const minutes = (t) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));
export function saoPauloNow(now = new Date()) {
  const p = Object.fromEntries(
    new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" })
      .formatToParts(now).map((x) => [x.type, x.value]),
  );
  return { day: `${p.year}-${p.month}-${p.day}`, time: `${p.hour}:${p.minute}` };
}
export function weekendCelebrations(events, now = new Date()) {
  const { day, time } = saoPauloNow(now);
  const end = (e) => (e.end_time ? minutes(e.end_time) : minutes(e.start_time) + 90);
  const live = (e) => e.date > day || (e.date === day && end(e) > minutes(time));
  const ok = events.filter((e) => CELEBRATION_KINDS.includes(e.type) && (!e.status || e.status !== "Cancelado"));
  const week = parseDay(day).getDay();
  const sat = week === 6 ? day : week === 0 ? addDays(day, -1) : addDays(day, 6 - week);
  const build = (s, next) => {
    const sun = addDays(s, 1);
    const all = ok.filter((e) => e.date === s || e.date === sun);
    const items = all.filter(live).sort((a, b) => (a.date + a.start_time).localeCompare(b.date + b.start_time));
    return {
      from: s,
      to: sun,
      next,
      had: all.length > 0,
      items: items.map((e) => ({
        ...e,
        when:
          e.date === day && minutes(e.start_time) <= minutes(time) ? "agora"
          : e.date === day ? "hoje"
          : e.date === addDays(day, 1) ? "amanhã"
          : null,
      })),
    };
  };
  const current = build(sat, false);
  if (current.items.length) return current;
  // Nada mais neste fim de semana (já encerrado ou sem programação):
  // mostra o próximo se ele tiver celebração cadastrada (06/12/2026).
  const following = build(addDays(sat, 7), true);
  return following.items.length || current.had ? following : current;
}
