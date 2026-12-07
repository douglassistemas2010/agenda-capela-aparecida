import { dateKey, parseDay } from "./domain.js";
export function recurringDates(first, until, mode, limit = 60) {
  const start = parseDay(first), end = parseDay(until);
  if (!Number.isFinite(+start) || !Number.isFinite(+end) || end < start) throw Error("Confira o período da repetição.");
  const dates = [];
  for (let i = 0; ; i++) {
    let d;
    if (mode === "semana") {
      d = new Date(start); d.setDate(start.getDate() + i * 7);
    } else {
      const last = new Date(start.getFullYear(), start.getMonth() + i + 1, 0, 12).getDate();
      d = new Date(start.getFullYear(), start.getMonth() + i, Math.min(start.getDate(), last), 12);
    }
    if (d > end) return dates;
    if (dates.length === limit) throw Error(`A repetição ultrapassa ${limit} datas. Reduza o período.`);
    dates.push(dateKey(d));
  }
}
