import { publishedAt } from "./notice-period.js";
// Mural chamativo (06/12/2026): o que chegou desde a última visita ganha selo "NOVO".
// Só conta o que tem até 21 dias (aviso antigo não fica piscando para quem instala agora).
export const MURAL_SEEN = "capela-mural-visto";
export function freshNotices(notices, seenAt, now = Date.now()) {
  return notices.filter((n) => publishedAt(n) > (seenAt || "") && now - new Date(publishedAt(n)).getTime() < 21 * 86400000);
}
