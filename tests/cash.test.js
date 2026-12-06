import test from "node:test";
import assert from "node:assert/strict";
import { byCategory, cashCsv, cashMonth, cashYear, movements } from "../src/cash.js";
import { roleLabel, canCash, canOrganize } from "../src/roles.js";

const entries = [
  { id: "a", kind: "Oferta", status: "Confirmado", method: "Dinheiro", amount: 200, paid_on: "2026-11-08", note: "Missa · coleta" },
  { id: "b", kind: "Oferta", status: "Confirmado", method: "Pix", amount: 50.5, paid_on: "2026-12-06", note: "Culto · coleta" },
  { id: "c", kind: "Contribuição", status: "Confirmado", method: "Pix", amount: 30, paid_on: "2026-12-02", parishioner_id: "p1" },
  { id: "d", kind: "Oferta", status: "Pendente", method: "Pix", amount: 999, paid_on: "2026-12-03", parishioner_id: "p1" },
  { id: "e", kind: "Dízimo", status: "Confirmado", method: "Dinheiro", amount: 1000, paid_on: "2026-12-03" },
];
const expenses = [
  { id: "x", spent_on: "2026-11-20", amount: 80, category: "Limpeza", description: "Produtos", method: "Dinheiro" },
  { id: "y", spent_on: "2026-12-04", amount: 45.25, category: "Liturgia", description: "Velas", method: "Dinheiro" },
  { id: "z", spent_on: "2026-12-05", amount: 10, category: "Liturgia", description: "Fósforo", method: "Pix" },
];

test("caixa: saldo anterior + entradas − despesas; sem dízimo e sem pendente", () => {
  const m = cashMonth(entries, expenses, "2026-12");
  assert.equal(m.opening, 120);
  assert.equal(m.income, 80.5);
  assert.equal(m.incomeCash, 0);
  assert.equal(m.incomePix, 80.5);
  assert.equal(m.out, 55.25);
  assert.equal(m.result, 25.25);
  assert.equal(m.balance, 145.25);
});

test("caixa: 12 meses, categorias e movimentos", () => {
  const y = cashYear(entries, expenses, "2026-12");
  assert.equal(y.length, 12);
  assert.deepEqual(y.at(-1), { comp: "2026-12", income: 80.5, out: 55.25 });
  assert.deepEqual(byCategory(expenses, "2026-12"), [{ category: "Liturgia", total: 55.25 }]);
  const list = movements(entries, expenses, "2026-12");
  assert.deepEqual(list.map((x) => x.id), ["b", "z", "y", "c"]);
  assert.equal(list.find((x) => x.id === "c").title, "Contribuição de dizimista (Pix)");
  const csv = cashCsv(list, { label: "dezembro", m: cashMonth(entries, expenses, "2026-12") });
  assert.ok(csv.includes('"04/12/2026";"Despesa";"Velas";"Liturgia";"Dinheiro";"-45,25"'));
  assert.ok(csv.includes('"Saldo em caixa";"";"";"145,25"'));
});

test("perfil Tesouraria de ofertas: caixa sim, gestão da Pastoral não", () => {
  assert.equal(roleLabel("tesouraria"), "Tesouraria de ofertas");
  assert.ok(canCash("tesouraria") && canCash("admin"));
  assert.ok(!canCash("agente_pastoral") && !canCash("dizimista"));
  assert.ok(!canOrganize("tesouraria"));
});
