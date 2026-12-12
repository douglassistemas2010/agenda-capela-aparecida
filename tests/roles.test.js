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
} from "../src/roles.js";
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
