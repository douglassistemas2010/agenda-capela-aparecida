// Período de cada comunicado do mural (início e fim). O banco já esconde do dizimista o que está
// fora do período; aqui ficam as regras da tela (situação, rótulo e atalhos de prazo).
const pad = (n) => String(n).padStart(2, "0");
export const dayKey = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export function addDays(key, days) {
  const [y, m, d] = key.split("-").map(Number);
  return dayKey(new Date(y, m - 1, d + days));
}
const br = (key) => key.split("-").reverse().slice(0, 2).join("/");

// Situação: "agendado" (ainda não começou), "ativo", "encerrado" ou "sem-fim" (antigo, sem data de fim).
export function noticeState(n, today = dayKey()) {
  const start = n?.starts_on || (n?.created_at || today).slice(0, 10);
  if (start > today) return "agendado";
  if (!n?.ends_on) return "sem-fim";
  return n.ends_on < today ? "encerrado" : "ativo";
}
export const isNoticeLive = (n, today = dayKey()) => ["ativo", "sem-fim"].includes(noticeState(n, today));

export function noticeLabel(n, today = dayKey()) {
  const s = noticeState(n, today);
  if (s === "agendado") return `Entra no ar em ${br(n.starts_on)}`;
  if (s === "encerrado") return `Encerrado em ${br(n.ends_on)}`;
  if (s === "sem-fim") return "No ar sem data de fim";
  return n.ends_on === today ? "No ar até hoje" : `No ar até ${br(n.ends_on)}`;
}

// Atalhos de prazo no cadastro (a partir da data de início).
export const QUICK_PERIODS = [
  { label: "1 semana", days: 6 },
  { label: "15 dias", days: 14 },
  { label: "1 mês", days: 29 },
];

// Ordem na lista da equipe: no ar primeiro, depois agendados, depois encerrados (mais recentes antes).
const ORDER = { ativo: 0, "sem-fim": 0, agendado: 1, encerrado: 2 };
export function sortNotices(list, today = dayKey()) {
  return list.slice().sort((a, b) => ORDER[noticeState(a, today)] - ORDER[noticeState(b, today)] || String(b.created_at).localeCompare(String(a.created_at)));
}
