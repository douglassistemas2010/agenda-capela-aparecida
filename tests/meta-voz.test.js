import test from "node:test";
import assert from "node:assert/strict";
import { goalView } from "../src/tithe-goal.js";
import { speechChunks } from "../src/speak.js";

test("meta do dízimo: porcentagem, meta alcançada e sem meta definida", () => {
  const v = goalView({ total: 1360, goal: 3000, competence: "2026-12" });
  assert.equal(v.pct, 45);
  assert.equal(v.reached, false);
  assert.equal(v.month, "dezembro");
  assert.match(v.totalText, /1\.360/);
  const ok = goalView({ total: 3200, goal: 3000, competence: "2026-11" });
  assert.equal(ok.reached, true);
  assert.equal(ok.month, "novembro");
  assert.match(ok.note, /Obrigado/);
  const sem = goalView({ total: 500, goal: null, competence: "2026-12" });
  assert.equal(sem.pct, 0);
  assert.equal(sem.reached, false);
});

test("meta do dízimo: o texto nunca cobra o fiel", () => {
  for (const args of [{ total: 0, goal: 3000 }, { total: 100, goal: 3000 }, { total: 4000, goal: 3000 }, { total: 10 }]) {
    assert.doesNotMatch(goalView(args).note, /pagar|falta|deve|atras/i);
  }
});

test("leitura em voz: texto longo vira trechos curtos sem perder palavras", () => {
  const texto = "Naquele tempo, disse Jesus aos discípulos: Vinde a mim. " .repeat(12);
  const partes = speechChunks(texto);
  assert.ok(partes.length > 1);
  assert.ok(partes.every((p) => p.length <= 180));
  assert.equal(partes.join(" ").replace(/\s+/g, " "), texto.replace(/\s+/g, " ").trim());
  assert.deepEqual(speechChunks(""), []);
});
