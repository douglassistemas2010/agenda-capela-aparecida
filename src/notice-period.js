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

// Quando o aviso entrou no mural: a hora da publicação ou, se foi agendado, o começo do dia de início.
const scheduled = (n) => !!n?.starts_on && n.starts_on > dayKey(new Date(n.created_at));
export function publishedAt(n) {
  if (!scheduled(n)) return new Date(n.created_at).toISOString();
  const [y, m, d] = n.starts_on.split("-").map(Number);
  return new Date(y, m - 1, d).toISOString();
}
// "Hoje, 14:30": com vários avisos no mesmo dia, a hora mostra qual é o mais novo.
export function noticeWhen(n, now = new Date()) {
  const at = new Date(publishedAt(n)), day = dayKey(at), today = dayKey(now);
  const label = day === today ? "Hoje" : day === addDays(today, -1) ? "Ontem" : null;
  if (!label) return at.toLocaleDateString("pt-BR", { day: "numeric", month: "short" }).replace(".", "").replace(" de ", " ");
  return scheduled(n) ? label : `${label}, ${pad(at.getHours())}:${pad(at.getMinutes())}`;
}
// Ordem do mural do dizimista: fixados primeiro, depois do mais novo para o mais antigo.
export const muralOrder = (list) => list.slice().sort((a, b) => !!b.pinned - !!a.pinned || publishedAt(b).localeCompare(publishedAt(a)));
// Quantos avisos aparecem antes do "Ver mais".
export const MURAL_FIRST = 3;

// Ordem na lista da equipe: no ar primeiro (fixados no topo), depois agendados, depois encerrados (mais recentes antes).
const ORDER = { ativo: 0, "sem-fim": 0, agendado: 1, encerrado: 2 };
export function sortNotices(list, today = dayKey()) {
  return list.slice().sort((a, b) => ORDER[noticeState(a, today)] - ORDER[noticeState(b, today)] || !!b.pinned - !!a.pinned || String(b.created_at).localeCompare(String(a.created_at)));
}
