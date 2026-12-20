import test from "node:test";
import assert from "node:assert/strict";
import { closingTasks, dashboard, goalStatus } from "../src/dashboard-data.js";
import { weekMissed, weekends } from "../src/tithe-month.js";

const pay = (id, over) => ({ id, kind: "Dízimo", amount: 100, status: "Confirmado", method: "Dinheiro", paid_on: "2026-11-08", competence: "2026-11", parishioner_id: "1", ...over });
const people = [
  { id: "1", name: "A", active: true, phone: "44998765432", birthday: "1970-12-02" },
  { id: "2", name: "B", active: true, legacy_last_contribution: "2026-09-10", birthday: "1980-12-07" },
  { id: "3", name: "C", active: true, legacy_last_contribution: "2026-01-10" },
  { id: "4", name: "D", active: true },
  { id: "5", name: "E", active: false, legacy_last_contribution: "2026-11-01" },
];
const run = (payments, closings = [], items = []) => dashboard({ payments, people, closings, items, percent: 60, today: "2026-11-30" });

test("painel usa as regras do Financeiro: recebimento, 60/40 e ofertas 100% capela", () => {
  const d = run([pay("a"), pay("o", { kind: "Oferta", amount: 30 }), pay("p", { status: "Pendente", amount: 70 }), pay("m", { paid_on: "2026-11-15", competence: "2026-08" })]);
  assert.deepEqual([d.now.total, d.now.parish, d.now.chapel, d.now.other, d.now.all], [200, 120, 80, 30, 230]);
  assert.deepEqual(d.waiting, { count: 1, total: 70 });
  assert.deepEqual(d.weeks.map((w) => w.total), [0, 100, 100, 0, 0]);
});
test("mês anterior sem fechar aparece; fechado não; atrasado vai para o mês atual", () => {
  const old = pay("a", { paid_on: "2026-10-11" });
  assert.deepEqual(run([old]).openMonths, [{ comp: "2026-10", total: 100 }]);
  const closings = [{ id: "c", competence: "2026-10", parish_percent: 60 }];
  const d = run([old, pay("tarde", { paid_on: "2026-10-31" })], closings, [{ contribution_id: "a", closing_id: "c" }]);
  assert.deepEqual(d.openMonths, []);
  assert.equal(d.now.total, 100);
  assert.deepEqual([d.months[10].total, d.months[10].closed], [100, true]);
});
test("pessoas: situação, celular, cuidado pastoral e aniversários (arquivado fora)", () => {
  const d = run([pay("a")]);
  assert.deepEqual(d.people, { total: 4, ativo: 2, anual: 1, parado: 1, cel: 1 });
  assert.deepEqual(d.care.map((x) => x.p.id), ["2"]);
  assert.deepEqual(d.birthdays.map((x) => x.p.id), ["1"]);
});
test("meses a fechar: até 2 separados; de 3 em diante um cartão só, pelo mais antigo", () => {
  const m = (comp, total) => ({ comp, total });
  assert.deepEqual(closingTasks([]), []);
  assert.deepEqual(closingTasks([m("2026-10", 10), m("2026-11", 20)]).map((x) => [x.comp, x.count]), [["2026-10", 1], ["2026-11", 1]]);
  assert.deepEqual(closingTasks([m("2026-09", 0.1), m("2026-10", 0.2), m("2026-11", 5)]), [{ comp: "2026-09", total: 5.3, count: 3 }]);
});
test("fim de semana que já passou sem lançamento vira alerta; o de hoje e os próximos não", () => {
  const at = (today, payments) => dashboard({ payments, people, closings: [], items: [], percent: 60, today }).weeks.map((w) => w.missed);
  const p = pay("a", { paid_on: "2026-12-06", competence: "2026-12" });
  assert.deepEqual(at("2026-12-20", [p]), [false, true, false, false]); // domingo, 20: 19–20 ainda em andamento
  assert.deepEqual(at("2026-12-21", [p]), [false, true, true, false]);
  assert.deepEqual(at("2026-12-20", [p, pay("w", { paid_on: "2026-12-13", competence: "2026-12", status: "Pendente" })]), [false, false, false, false]); // falta só conferir
});
test("fim de semana sem lançamento: vale a partir do dia seguinte e oferta a conferir não conta", () => {
  const w = weekends("2026-12")[1];
  assert.equal(weekMissed(w, [], [], "2026-12-13"), false); // ainda é o próprio domingo
  assert.equal(weekMissed(w, [], [], "2026-12-14"), true);
  assert.equal(weekMissed(w, [], [pay("o", { kind: "Oferta", paid_on: "2026-12-13", status: "Pendente" })], "2026-12-14"), true);
  assert.equal(weekMissed(w, [pay("d", { paid_on: "2026-12-12" })], [], "2026-12-14"), false);
});
test("meta x devolvido: porcentagem para baixo, quanto falta e meta batida", () => {
  assert.equal(goalStatus(100, 0), null);
  const s = goalStatus(255, 15000);
  assert.deepEqual([s.goal, s.pctText, s.left, s.reached], [15000, "1%", 14745, false]);
  assert.equal(goalStatus(10, 15000).pctText, "menos de 1%");
  assert.deepEqual([goalStatus(0, 100).pctText, goalStatus(0, 100).bar], ["0%", 0]);
  assert.deepEqual([goalStatus(99.99, 100).pct, goalStatus(99.99, 100).reached], [99, false]);
  assert.deepEqual([goalStatus(130, 100).pct, goalStatus(130, 100).bar, goalStatus(130, 100).left, goalStatus(130, 100).reached], [130, 100, 0, true]);
});
