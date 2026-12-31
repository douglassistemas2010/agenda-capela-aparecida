// Perfis da equipe (20/12/2026): a mesma pessoa pode ter mais de um. Um arquivo só, usado pela tela
// "Usuários", pela Edge Function equipe-usuarios e pelos testes; o banco confere de novo (migração 045).
// A ordem importa: o primeiro vira o perfil principal (profiles.role), o resto vai em extra_roles.
export const STAFF_ROLES = [
  ["agente_pastoral", "Pastoral do Dízimo"],
  ["tesouraria", "Tesouraria de ofertas"],
  ["admin", "Administrador"],
];
const order = STAFF_ROLES.map(([key]) => key);

// Lista válida, sem repetição e na ordem certa; null se vazia, desconhecida ou Administrador com outro.
export function staffRoles(list) {
  const set = new Set(Array.isArray(list) ? list : [list]);
  if (!set.size || [...set].some((r) => !order.includes(r)) || (set.has("admin") && set.size > 1)) return null;
  return order.filter((r) => set.has(r));
}

// Toque num perfil: marca ou desmarca. O Administrador já tem tudo, então fica sempre sozinho.
export function toggleRole(list, role) {
  if (list.includes(role)) return list.filter((r) => r !== role);
  if (role === "admin") return ["admin"];
  return order.filter((r) => r === role || (r !== "admin" && list.includes(r)));
}
export const staffRolesLabel = (list) =>
  STAFF_ROLES.filter(([key]) => list.includes(key)).map(([, label]) => label).join(" + ");
