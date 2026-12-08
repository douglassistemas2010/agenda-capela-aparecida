// 07/12/2026 (Douglas): o app tem UM link só; o perfil vem do login de quem entra.
// ?visao=adm|pastoral|tesouraria|dizimista vale apenas na prévia local (PREVIA-APP.html),
// para escolher o perfil fictício da demonstração.
const aliases = { adm: "admin", admin: "admin", pastoral: "agente_pastoral", agente_pastoral: "agente_pastoral", tesouraria: "tesouraria", dizimista: "dizimista" };
export function entryRole(search) {
  const p = new URLSearchParams(search);
  return aliases[(p.get("visao") || p.get("ver") || p.get("as") || "").toLowerCase()] || null;
}
// Links antigos (?visao, ?ver, ?as, ?embed) não têm mais efeito no app real: saem do endereço.
const OLD = ["visao", "ver", "as", "embed"];
export function cleanEntryParams(href) {
  const url = new URL(href);
  const had = OLD.filter((k) => url.searchParams.has(k));
  if (!had.length) return null;
  had.forEach((k) => url.searchParams.delete(k));
  return url.pathname + url.search + url.hash;
}
