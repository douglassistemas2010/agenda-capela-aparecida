// Mural chamativo (06/12/2026): o que chegou desde a última visita ganha selo "NOVO".
// Só conta o que tem até 21 dias (aviso antigo não fica piscando para quem instala agora).
export const MURAL_SEEN = "capela-mural-visto";
export function freshNotices(notices, seenAt, now = Date.now()) {
  return notices.filter((n) => n.created_at > (seenAt || "") && now - new Date(n.created_at).getTime() < 21 * 86400000);
}
