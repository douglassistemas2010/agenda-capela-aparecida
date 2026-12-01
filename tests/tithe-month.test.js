import test from "node:test";
import assert from "node:assert/strict";
import { weekends, weekendOf, launchDate, monthRows, summary, parseValue, cashMonth } from "../src/tithe-month.js";
import { fetchAll } from "../src/fetch-all.js";

test("fins de semana cobrem todos os dias de qualquer mês, sem sobreposição", () => {
  for (let y = 2025; y <= 2030; y++)
    for (let m = 1; m <= 12; m++) {
      const comp = `${y}-${String(m).padStart(2, "0")}`;
      const list = weekends(comp);
      for (let d = 1; d <= new Date(y, m, 0).getDate(); d++) {
        const day = `${comp}-${String(d).padStart(2, "0")}`;
        assert.equal(list.filter((w) => day >= w.from && day <= w.to).length, 1, day);
      }
    }
});
test("segunda 30/11/2026 pertence ao fim de semana 28–29, com data de domingo", () => {
  const w = weekendOf(weekends("2026-11"), "2026-11-30");
  assert.equal(w.label, "28–29");
  assert.equal(launchDate(w, "2026-11-30"), "2026-11-29");
  assert.equal(launchDate(w, "2026-11-28"), "2026-11-28");
  assert.equal(launchDate(w, "2026-11-25"), "2026-11-25");
  assert.equal(launchDate(w, "2026-11-10"), null);
});
test("atrasado de mês fechado entra no próximo mês aberto e nunca some nem duplica", () => {
  const p = (id, paid_on) => ({ id, kind: "Dízimo", paid_on, amount: 10, status: "Confirmado", method: "Pix" });
  const pays = [p("a", "2026-10-10"), p("tarde", "2026-10-31"), p("b", "2026-11-08"), { ...p("o", "2026-11-08"), kind: "Oferta" }];
  const closings = [{ id: "c", competence: "2026-10" }];
  const items = [{ contribution_id: "a", closing_id: "c" }];
  assert.deepEqual(monthRows(pays, closings, items, "2026-10").map((x) => x.id), ["a"]);
  assert.deepEqual(monthRows(pays, closings, items, "2026-11").map((x) => x.id), ["tarde", "b"]);
  assert.equal(cashMonth("2026-12-05", new Set(["2026-12"])), "2027-01");
});
test("60/40 fecha com o total, só confirmados, e conta dizimista uma vez", () => {
  const people = [{ id: "1", linked_user_id: "u1" }];
  const s = summary([
    { amount: 33.33, status: "Confirmado", method: "Dinheiro", parishioner_id: "1" },
    { amount: 0.02, status: "Confirmado", method: "Pix", user_id: "u1" },
    { amount: 99, status: "Pendente", method: "Pix", parishioner_id: "2" },
  ], people);
  assert.deepEqual(s, { total: 33.35, cash: 33.33, pix: 0.02, parish: 20.01, chapel: 13.34, givers: 1 });
});
test("valor digitado: vírgula, ponto decimal e milhar", () => {
  assert.deepEqual(["50", "50,5", "50.5", "1.250,50", "1.250", ""].map(parseValue), [50, 50.5, 50.5, 1250.5, 1250, 0]);
});
test("leitura passa do limite de 1.000 linhas", async () => {
  const rows = Array.from({ length: 2300 }, (_, id) => ({ id }));
  const db = { from: () => ({ select: () => ({ order: () => ({ range: async (a, b) => ({ data: rows.slice(a, b + 1), error: null }) }) }) }) };
  assert.equal((await fetchAll(db, "x")).data.length, 2300);
});
