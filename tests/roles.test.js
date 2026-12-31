import test from "node:test";
import assert from "node:assert/strict";
import {
  roleKeys,
  roleLabel,
  canOrganize,
  canOfferings,
  visiblePayments,
  visibleAudit,
  canManageContributions,
  canConfirm,
  canCash,
  rolesOf,
  rolesLabel,
} from "../src/roles.js";
import { staffRoles, toggleRole, staffRolesLabel } from "../supabase/functions/_shared/staff-roles.js";
test("Perfis separam agenda, acompanhamento e conferência financeira", () => {
  assert.equal(roleKeys.length, 4); // + Tesouraria de ofertas (06/12/2026)
  assert.equal(roleLabel("agente_pastoral"), "Pastoral do Dízimo");
  for (const [role, agenda, financial, confirmation] of [
    ["admin", true, true, true],
    ["agente_pastoral", true, true, false],
    ["dizimista", false, false, false],
    ["tesouraria", false, false, false],
    ["pastoral_dizimo", false, false, false],
    ["secretaria", false, false, false],
    ["desconhecido", false, false, false],
    [undefined, false, false, false],
  ]) {
    assert.deepEqual(
      [canOrganize(role), canManageContributions(role), canConfirm(role)],
      [agenda, financial, confirmation],
      role,
    );
  }
});
test("Ofertas: só Tesouraria e Administrador; a Pastoral do Dízimo fica só com o dízimo", () => {
  const rows = ["Dízimo", "Oferta", "Contribuição"].map((kind) => ({ kind }));
  const log = [
    { entity: "contribuicao", summary: "Dízimo R$ 50,00" }, { entity: "contribuicao", summary: "Oferta R$ 9,00" },
    { entity: "despesa", summary: "Velas" }, { entity: "fechamento", summary: "Mês fechado" },
  ];
  assert.ok(canOfferings("admin") && canOfferings("tesouraria"));
  assert.ok(!canOfferings("agente_pastoral") && !canOfferings("dizimista"));
  assert.deepEqual(visiblePayments("agente_pastoral", rows).map((p) => p.kind), ["Dízimo"]);
  assert.equal(visiblePayments("admin", rows).length, 3);
  assert.equal(visiblePayments("dizimista", rows).length, 3); // o fiel vê as próprias ofertas
  assert.deepEqual(visibleAudit("agente_pastoral", log).map((a) => a.summary), ["Dízimo R$ 50,00", "Mês fechado"]);
  assert.equal(visibleAudit("admin", log).length, 4);
});
test("Mais de um perfil: os acessos se somam", () => {
  const dois = rolesOf({ role: "agente_pastoral", extra_roles: ["tesouraria"] });
  assert.deepEqual(dois, ["agente_pastoral", "tesouraria"]);
  assert.deepEqual([canOrganize(dois), canCash(dois), canOfferings(dois), canConfirm(dois)], [true, true, true, false]);
  assert.equal(visiblePayments(dois, [{ kind: "Dízimo" }, { kind: "Oferta" }]).length, 2);
  assert.equal(visibleAudit(dois, [{ entity: "despesa", summary: "Velas" }]).length, 1);
  assert.equal(rolesLabel(dois), "Pastoral + Tesouraria");
  assert.equal(rolesLabel(["tesouraria"]), "Tesouraria de ofertas");
  assert.deepEqual(rolesOf({ role: "tesouraria" }), ["tesouraria"]); // banco sem a migração 045
  assert.deepEqual([rolesOf(null), rolesLabel([])], [[], ""]);
  // Escolha na tela e conferência no servidor.
  assert.deepEqual(staffRoles(["tesouraria", "agente_pastoral", "tesouraria"]), dois);
  assert.deepEqual(staffRoles("admin"), ["admin"]); // formato do site anterior
  for (const ruim of [[], undefined, "", ["dizimista"], ["admin", "tesouraria"], ["x"]]) assert.equal(staffRoles(ruim), null);
  assert.deepEqual(toggleRole(["agente_pastoral"], "tesouraria"), dois);
  assert.deepEqual(toggleRole(dois, "admin"), ["admin"]);
  assert.deepEqual(toggleRole(["admin"], "tesouraria"), ["tesouraria"]);
  assert.deepEqual(toggleRole(dois, "agente_pastoral"), ["tesouraria"]);
  assert.equal(staffRolesLabel(dois), "Pastoral do Dízimo + Tesouraria de ofertas");
});
