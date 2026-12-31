export const roles = {
  admin: "Administrador",
  agente_pastoral: "Pastoral do Dízimo",
  dizimista: "Dizimista",
  tesouraria: "Tesouraria de ofertas",
};
export const roleLabel = (role) => roles[role] || "Aguardando definição";
export const roleKeys = Object.keys(roles);
// Uma pessoa pode ter mais de um perfil (20/12/2026, migração 045): as regras abaixo aceitam um perfil
// ou a lista, e os acessos se somam. `profile.role` é o principal (Pastoral antes de Tesouraria).
export const rolesOf = (profile) => (profile?.role ? [profile.role, ...(profile.extra_roles || [])] : []);
// Com dois perfis, nomes curtos: no topo do celular o nome inteiro cobriria o da capela.
const shortRoles = { agente_pastoral: "Pastoral", tesouraria: "Tesouraria" };
export const rolesLabel = (list) => list.map((r) => (list.length > 1 && shortRoles[r]) || roleLabel(r)).join(" + ");
const has = (role, allowed) => [role].flat().some((r) => allowed.includes(r));
export const canOrganize = (role) => has(role, ["admin", "agente_pastoral"]);
export const canManageContributions = canOrganize;
export const canConfirm = (role) => has(role, ["admin"]);
// Caixa das ofertas (despesas): só Tesouraria e Administrador; a Pastoral não vê (06/12/2026).
export const canCash = (role) => has(role, ["admin", "tesouraria"]);
// Ofertas e contribuições (12/12/2026): só Tesouraria e Administrador. A Pastoral do Dízimo vê e
// lança só dízimo; o banco garante o mesmo (migração 036). O fiel vê sempre o que é dele.
export const canOfferings = canCash;
export const visiblePayments = (role, rows) =>
  canOrganize(role) && !canOfferings(role) ? rows.filter((p) => p.kind === "Dízimo") : rows;
export const visibleAudit = (role, rows) =>
  canOrganize(role) && !canOfferings(role)
    ? rows.filter((a) => a.entity !== "despesa" && (a.entity !== "contribuicao" || String(a.summary).startsWith("Dízimo ")))
    : rows;
