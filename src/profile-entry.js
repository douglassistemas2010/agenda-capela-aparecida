const aliases = { adm: "admin", admin: "admin", pastoral: "agente_pastoral", agente_pastoral: "agente_pastoral", tesouraria: "tesouraria", dizimista: "dizimista" };
export function entryRole(search) {
  const p = new URLSearchParams(search);
  return aliases[(p.get("visao") || p.get("ver") || p.get("as") || "").toLowerCase()] || null;
}
export const authStorageKey = (role) => role ? `capela-auth-${role}` : undefined;
export function entryRedirect(location, role) {
  return location.origin + location.pathname + (role ? "?visao=" + role : "");
}
export const entryMatches = (requested, profile) => !requested || requested === profile?.role;
