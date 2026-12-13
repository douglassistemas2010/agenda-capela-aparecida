import test from "node:test";
import assert from "node:assert/strict";
import { activity, formatPhone, lastTithe, life, mobile, monthsAgo, phoneHint , coveredUntil } from "../src/parishioner-life.js";

const today = "2026-11-30";
const pay = (over) => ({ kind: "Dízimo", amount: 50, status: "Confirmado", paid_on: "2026-11-08", competence: "2026-11", parishioner_id: "1", ...over });

test("ativo até 3 meses, anual até 12, depois sem devolver", () => {
  const at = (d) => activity({ id: "1", legacy_last_contribution: d }, [], today);
  assert.deepEqual(
    ["2026-08-30", "2026-08-29", "2025-11-30", "2025-11-29", null].map(at),
    ["ativo", "anual", "anual", "parado", "parado"],
  );
  assert.equal(monthsAgo("2026-05-31", 3), "2026-02-28");
});
test("situação usa só dízimo confirmado e a data mais recente entre app e matriz", () => {
  const p = { id: "1", linked_user_id: "u1", legacy_last_contribution: "2024-01-01" };
  assert.equal(activity(p, [pay({ status: "Pendente" })], today), "parado");
  assert.equal(activity(p, [pay({ kind: "Oferta" })], today), "parado");
  assert.equal(activity(p, [pay({ parishioner_id: "2" })], today), "parado");
  assert.equal(activity(p, [pay({ parishioner_id: null, user_id: "u1" })], today), "ativo");
  assert.equal(lastTithe({ ...p, legacy_last_contribution: "2026-11-09" }, [pay()]), "2026-11-09");
});
test("celular exige DDD e nove dígitos; fixo e sem DDD entram em Sem celular", () => {
  assert.equal(mobile({ phone: "44998765432" }), "44998765432");
  assert.equal(mobile({ phone: "(44) 99876-5432" }), "44998765432");
  assert.equal(mobile({ phone: null, secondary_phone: "44998765432" }), "44998765432");
  assert.equal(mobile({ phone: "4436491234" }), null);
  assert.equal(mobile({ phone: "998765432" }), null);
  assert.equal(formatPhone("44998765432"), "(44) 99876-5432");
  assert.equal(phoneHint({ notes: "Origem: X.pdf; página 2. Telefone original sem DDD confirmado: 99876-5432" }), "99876-5432");
  assert.equal(phoneHint({ notes: "Origem: X.pdf; página 2." }), null);
});
test("vida do dizimista: 12 meses por tipo, total geral e pendente fora", () => {
  const l = life({ id: "1" }, [
    pay({ amount: 0.1 }), pay({ amount: 0.2, competence: "2026-10", paid_on: "2026-10-04" }),
    pay({ kind: "Oferta", amount: 30 }), pay({ kind: "Contribuição", amount: 20 }),
    pay({ amount: 99, status: "Pendente" }), pay({ amount: 5, competence: "2024-01", paid_on: "2024-01-07" }),
  ], today);
  assert.deepEqual([l.tithe, l.offer, l.contrib, l.total, l.givenMonths, l.average, l.since, l.mine.length], [0.3, 30, 20, 55.3, 2, 0.15, "2024-01-07", 6]);
});

test("quem adiantou o ano continua em dia nos meses seguintes", () => {
  const person = { id: "adiantado" };
  const ahead = ["2026-01", "2026-06", "2026-12"].map((competence, i) => ({ id: "a" + i, kind: "Dízimo", status: "Confirmado", parishioner_id: "adiantado", paid_on: "2026-01-10", competence, amount: 50 }));
  assert.equal(activity(person, ahead, "2026-11-20"), "ativo");
  assert.equal(coveredUntil(person, ahead, "2026-11-20"), "2026-11-20");
  assert.equal(activity(person, ahead.slice(0, 1), "2026-11-20"), "anual");
  assert.equal(coveredUntil(person, ahead, "2027-02-10"), "2026-12-28");
});
