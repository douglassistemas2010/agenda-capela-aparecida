import test from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { cleanMoney, maskDate, maskTime, moneyNumber, moneyText, readDate, readTime, showMoney } from "../src/masks.js";

test("valor: digitar 50 vale R$ 50,00 (não R$ 0,50) e fica com máscara depois", () => {
  const type = (keys) => [...keys].reduce((v, k) => cleanMoney(showMoney(v, false) + k, k === "."), "");
  assert.equal(showMoney(type("50"), true), "R$ 50,00");
  assert.equal(showMoney(type("1250"), false), "R$ 1.250");
  assert.equal(showMoney(type("1250,5"), true), "R$ 1.250,50");
  assert.equal(showMoney(type("33.33"), true), "R$ 33,33");
  assert.equal(showMoney(type("12,3456"), true), "R$ 12,34");
  assert.equal(showMoney(type("0050"), true), "R$ 50,00");
  assert.equal(showMoney(type(",5"), true), "R$ 0,50");
  assert.equal(showMoney("", true), "");
  assert.equal(moneyNumber(type("1250,5")), 1250.5);
  assert.deepEqual([0, 50, 33.33, 1250.5].map((n) => moneyNumber(moneyText(n))), [0, 50, 33.33, 1250.5]);
});
test("data e hora: máscara e recusa do que não existe", () => {
  assert.equal(maskDate("10051960"), "10/05/1960");
  assert.equal(maskDate("1005"), "10/05");
  assert.deepEqual(["10/05/1960", "31/02/2026", "10/05", "29/02/2028", "00/01/2020"].map(readDate), ["1960-05-10", null, null, "2028-02-29", null]);
  assert.equal(maskTime("0930"), "09:30");
  assert.deepEqual(["09:30", "24:00", "9"].map(readTime), ["09:30", null, null]);
});
test("regra do Douglas: nenhum componente padrão do navegador nas telas", () => {
  const bad = [];
  const rules = /type="(date|time|number|checkbox|radio|month|datetime-local|color|range)"|<select\b|<details\b|<datalist\b|<progress\b|window\.(confirm|alert|prompt)\(|beforeunload|(^|\s)title=(?!\{c\.label\}|"Já é dizimista)/;
  for (const f of readdirSync(new URL("../src", import.meta.url)).filter((x) => x.endsWith(".jsx"))) {
    const s = readFileSync(new URL("../src/" + f, import.meta.url), "utf8");
    s.split("\n").forEach((l, i) => (rules.test(l) || (f !== "ui.jsx" && /type="file"/.test(l))) && bad.push(`${f}:${i + 1} ${l.trim().slice(0, 80)}`));
  }
  assert.deepEqual(bad, []);
});
