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

import { addDays, isNoticeLive, noticeLabel, noticeState, sortNotices } from "../src/notice-period.js";

test("comunicado: só fica no ar entre o início e o fim", () => {
  const hoje = "2026-12-18";
  assert.equal(noticeState({ starts_on: "2026-12-18", ends_on: "2026-12-18" }, hoje), "ativo");
  assert.equal(noticeLabel({ starts_on: "2026-12-18", ends_on: "2026-12-18" }, hoje), "No ar até hoje");
  assert.equal(noticeState({ starts_on: "2026-12-20", ends_on: "2026-12-27" }, hoje), "agendado");
  assert.equal(noticeLabel({ starts_on: "2026-12-20", ends_on: "2026-12-27" }, hoje), "Entra no ar em 20/12");
  assert.equal(noticeState({ starts_on: "2026-12-01", ends_on: "2026-12-17" }, hoje), "encerrado");
  assert.equal(isNoticeLive({ starts_on: "2026-12-01", ends_on: "2026-12-17" }, hoje), false);
  assert.equal(noticeState({ created_at: "2026-12-06T13:00:00Z" }, hoje), "sem-fim");
  assert.equal(addDays("2026-12-28", 6), "2027-01-03");
  const ord = sortNotices([
    { id: "fim", starts_on: "2026-12-01", ends_on: "2026-12-10", created_at: "2026-12-10" },
    { id: "agenda", starts_on: "2026-12-25", ends_on: "2026-12-31", created_at: "2026-12-17" },
    { id: "ar", starts_on: "2026-12-15", ends_on: "2026-12-22", created_at: "2026-12-15" },
  ], hoje).map((n) => n.id);
  assert.deepEqual(ord, ["ar", "agenda", "fim"]);
});

test("cartão da capela: barras na mesma escala e texto deixa claro que é da comunidade", () => {
  const v = goalView({ total: 1500, goal: 3000 });
  assert.equal(v.goalWidth, 100);
  assert.equal(v.totalWidth, 50);
  const passou = goalView({ total: 4000, goal: 3000 });
  assert.equal(passou.totalWidth, 100);
  assert.equal(passou.goalWidth, 75);
  assert.match(goalView({ total: 10, goal: 3000 }).note, /todos os dizimistas/);
});
