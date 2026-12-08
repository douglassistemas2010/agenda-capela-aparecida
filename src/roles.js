export const roles = {
  admin: "Administrador",
  agente_pastoral: "Pastoral do Dízimo",
  dizimista: "Dizimista",
  tesouraria: "Tesouraria de ofertas",
};
export const roleLabel = (role) => roles[role] || "Aguardando definição";
export const roleKeys = Object.keys(roles);
export const canOrganize = (role) =>
  ["admin", "agente_pastoral"].includes(role);
export const canManageContributions = canOrganize;
export const canConfirm = (role) => role === "admin";
// Caixa das ofertas (despesas): só Tesouraria e Administrador; a Pastoral não vê (06/12/2026).
export const canCash = (role) => ["admin", "tesouraria"].includes(role);
