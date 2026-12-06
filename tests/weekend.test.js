import test from "node:test";
import assert from "node:assert/strict";
import { weekendEvent } from "../src/weekend.js";
test("Cartão usa celebração confirmada do fim de semana e ignora cancelamentos e passado", () => {
  const base = { type: "Missa", status: "Confirmado", start_time: "09:00" };
  const result = weekendEvent(
    [
      { ...base, id: "passada", date: "2026-11-22" },
      { ...base, id: "semana", date: "2026-11-23" },
      { ...base, id: "cancelada", date: "2026-11-28", status: "Cancelado" },
      {
        ...base,
        id: "proxima",
        type: "Culto da Palavra",
        date: "2026-11-29",
        start_time: "19:00",
      },
    ],
    new Date("2026-11-22T15:00:00Z"),
  );
  assert.equal(result.event.id, "proxima");
  assert.equal(result.from, "2026-11-28");
  assert.equal(result.to, "2026-11-29");
});
test("Sem evento, não inventa missa, celebração ou horário", () => {
  const result = weekendEvent([], new Date("2026-11-23T15:00:00Z"));
  assert.equal(result.event, null);
  assert.equal(result.from, "2026-11-28");
});
import { weekendCelebrations } from "../src/weekend.js";
const ev = (id, date, start_time, type = "Missa", end_time = null) => ({ id, date, start_time, end_time, type });
const at = (iso) => new Date(iso + "-03:00");
test("topo do fiel: sábado e domingo, Missa e Celebração da Palavra, em ordem", () => {
  const list = [ev("dom", "2026-12-06", "09:00", "Culto da Palavra"), ev("sab", "2026-12-05", "19:00"), ev("casamento", "2026-12-05", "16:00", "Casamento"), ev("seg", "2026-12-07", "19:00")];
  const r = weekendCelebrations(list, at("2026-12-04T10:00"));
  assert.deepEqual([r.from, r.to, r.items.map((e) => e.id + ":" + e.when)], ["2026-12-05", "2026-12-06", ["sab:amanhã", "dom:null"]]);
});
test("durante a celebração aparece 'agora'; depois de acabar some; domingo à noite mostra o próximo fim de semana", () => {
  const list = [ev("sab", "2026-12-05", "19:00", "Missa", "20:00"), ev("dom", "2026-12-06", "09:00", "Culto da Palavra"), ev("prox", "2026-12-12", "19:00")];
  assert.deepEqual(weekendCelebrations(list, at("2026-12-05T19:30")).items.map((e) => e.id + ":" + e.when), ["sab:agora", "dom:amanhã"]);
  assert.deepEqual(weekendCelebrations(list, at("2026-12-05T20:05")).items.map((e) => e.id), ["dom"]);
  const r = weekendCelebrations(list, at("2026-12-06T21:00"));
  assert.deepEqual([r.from, r.items.map((e) => e.id)], ["2026-12-12", ["prox"]]);
});
test("sem nada cadastrado, mostra só o fim de semana, sem inventar horário", () => {
  const r = weekendCelebrations([], at("2026-12-07T10:00"));
  assert.deepEqual([r.from, r.to, r.items], ["2026-12-12", "2026-12-13", []]);
});
test("fim de semana atual sem programação: mostra o próximo que tem celebração", () => {
  const list = [ev("dia12", "2026-12-12", "19:30", "Culto da Palavra", "20:30")];
  const r = weekendCelebrations(list, at("2026-12-06T10:00"));
  assert.deepEqual([r.from, r.next, r.items.map((e) => e.id)], ["2026-12-12", true, ["dia12"]]);
  const vazio = weekendCelebrations([], at("2026-12-06T10:00"));
  assert.deepEqual([vazio.from, vazio.next, vazio.items], ["2026-12-05", false, []]);
});
