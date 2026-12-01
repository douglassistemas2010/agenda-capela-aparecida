// Máscaras puras (valor e data), usadas pelos componentes de ui.jsx.

// Valor interno: só dígitos e vírgula ("1250,5"). Digitar 50 vale R$ 50,00.
export function cleanMoney(raw, typedDot = false) {
  let s = String(raw);
  if (typedDot) s = s.replace(/\.$/, ",");
  s = s.replace(/[^\d,]/g, "");
  const i = s.indexOf(",");
  let int = (i < 0 ? s : s.slice(0, i)).replace(/^0+(?=\d)/, "").slice(0, 7);
  if (i < 0) return int;
  return (int || "0") + "," + s.slice(i + 1).replace(/,/g, "").slice(0, 2);
}
// full = fora do campo: sempre com centavos (R$ 1.250,50).
export function showMoney(value, full) {
  if (!value) return "";
  const [int, dec] = value.split(",");
  const grouped = (int || "0").replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  const cents = full ? "," + (dec || "").padEnd(2, "0") : dec === undefined ? "" : "," + dec;
  return "R$ " + grouped + cents;
}
export const moneyText = (n) => (n ? String(Math.round(Number(n) * 100) / 100).replace(".", ",") : "");
export const moneyNumber = (value) => Math.round((Number(String(value || "").replace(/\./g, "").replace(",", ".")) || 0) * 100) / 100;

export function maskDate(raw) {
  const d = String(raw).replace(/\D/g, "").slice(0, 8);
  return [d.slice(0, 2), d.slice(2, 4), d.slice(4)].filter(Boolean).join("/");
}
export const showDate = (iso) => (iso ? iso.slice(0, 10).split("-").reverse().join("/") : "");
// "31/02/2026" ou incompleto -> null.
export function readDate(text) {
  const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(text);
  if (!m) return null;
  const d = new Date(+m[3], m[2] - 1, +m[1], 12);
  return d.getFullYear() === +m[3] && d.getMonth() === m[2] - 1 && d.getDate() === +m[1] && +m[3] >= 1900 ? `${m[3]}-${m[2]}-${m[1]}` : null;
}
export function maskTime(raw) {
  const d = String(raw).replace(/\D/g, "").slice(0, 4);
  return d.length > 2 ? d.slice(0, 2) + ":" + d.slice(2) : d;
}
export const readTime = (text) => (/^([01]\d|2[0-3]):[0-5]\d$/.test(text) ? text : null);
