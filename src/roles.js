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
// Ofertas e contribuições (12/12/2026): só Tesouraria e Administrador. A Pastoral do Dízimo vê e
// lança só dízimo; o banco garante o mesmo (migração 036). O fiel vê sempre o que é dele.
export const canOfferings = canCash;
export const visiblePayments = (role, rows) =>
  canOrganize(role) && !canOfferings(role) ? rows.filter((p) => p.kind === "Dízimo") : rows;
export const visibleAudit = (role, rows) =>
  canOrganize(role) && !canOfferings(role)
    ? rows.filter((a) => a.entity !== "despesa" && (a.entity !== "contribuicao" || String(a.summary).startsWith("Dízimo ")))
    : rows;
