import test from "node:test";
import assert from "node:assert/strict";
import { SOURCES } from "../src/gospel.js";
import { dailyMessages, messageOfDay, messagePeriod } from "../src/daily-messages.js";

test("Evangelho é pedido pela data do celular, nunca 'hoje' do servidor", () => {
  const [cnbb, reserva] = SOURCES;
  assert.equal(cnbb.url("2026-12-18"), "https://api-liturgia-diaria.vercel.app/?date=2026-12-18");
  assert.equal(reserva.url("2026-12-18"), "https://liturgia.up.railway.app/v2/?dia=18&mes=12&ano=2026");
});

test("resposta de outro dia é recusada (ex.: às 22h a fonte já respondia o dia seguinte)", () => {
  const [cnbb, reserva] = SOURCES;
  assert.ok(cnbb.sameDay({ date: "2026-12-18" }, "2026-12-18"));
  assert.ok(!cnbb.sameDay({ date: "2026-12-19" }, "2026-12-18"));
  assert.ok(reserva.sameDay({ data: "18/12/2026" }, "2026-12-18"));
  assert.ok(!reserva.sameDay({ data: "19/12/2026" }, "2026-12-18"));
});

test("mensagem troca de manhã, à tarde e à noite, e é a mesma dentro do período", () => {
  const d = (h, m = 0) => new Date(2026, 11, 18, h, m);
  assert.deepEqual([messagePeriod(d(8)), messagePeriod(d(12)), messagePeriod(d(19))], [0, 1, 2]);
  assert.notDeepEqual(messageOfDay(d(8)), messageOfDay(d(14)));
  assert.notDeepEqual(messageOfDay(d(14)), messageOfDay(d(20)));
  assert.deepEqual(messageOfDay(d(6)), messageOfDay(d(11, 59)));
});

test("todas as 62 mensagens aparecem no ciclo e Salmos seguem a citação litúrgica", () => {
  const seen = new Set();
  for (let i = 0; i < 62 * 3; i++) seen.add(messageOfDay(new Date(2026, 0, 1 + Math.floor(i / 3), [8, 14, 20][i % 3]))[1] + messageOfDay(new Date(2026, 0, 1 + Math.floor(i / 3), [8, 14, 20][i % 3]))[0]);
  assert.equal(seen.size, dailyMessages.length);
  for (const [, ref] of dailyMessages) if (ref.startsWith("Salmo") && !ref.startsWith("Salmo 150")) assert.match(ref, /^Salmo \d+\(\d+\),/);
});
