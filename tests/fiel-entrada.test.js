import test from "node:test";
import assert from "node:assert/strict";
import { digits, isoDate, maskPhone, pinFromBirth } from "../src/fiel-entrada.js";

const hoje = new Date("2026-12-05T12:00:00Z");

test("data de nascimento: dia/mês/ano digitados viram AAAA-MM-DD", () => {
  assert.equal(isoDate({ d: "14", m: "03", y: "1952" }, hoje), "1952-03-14");
  assert.equal(isoDate({ d: "5", m: "1", y: "1960" }, hoje), "1960-01-05");
});

test("data de nascimento: recusa datas impossíveis, futuras ou incompletas", () => {
  assert.equal(isoDate({ d: "31", m: "02", y: "1970" }, hoje), null);
  assert.equal(isoDate({ d: "29", m: "02", y: "1971" }, hoje), null);
  assert.equal(isoDate({ d: "29", m: "02", y: "1972" }, hoje), "1972-02-29");
  assert.equal(isoDate({ d: "01", m: "01", y: "2030" }, hoje), null);
  assert.equal(isoDate({ d: "01", m: "13", y: "1970" }, hoje), null);
  assert.equal(isoDate({ d: "10", m: "10", y: "70" }, hoje), null);
  assert.equal(isoDate({ d: "", m: "10", y: "1970" }, hoje), null);
  assert.equal(isoDate({ d: "10", m: "10", y: "1899" }, hoje), null);
});

test("celular: máscara com DDD para fixo e celular", () => {
  assert.equal(maskPhone("44999186911"), "(44) 9 9918-6911");
  assert.equal(maskPhone("4436491234"), "(44) 3649-1234");
  assert.equal(maskPhone("(44) 9 9918-69119999"), "(44) 9 9918-6911");
  assert.equal(digits("nº 12a3", 12), "123");
});

test("PIN: não aceita dia+mês nem o ano do nascimento", () => {
  const b = { d: "14", m: "03", y: "1952" };
  assert.equal(pinFromBirth("1403", b), true);
  assert.equal(pinFromBirth("1952", b), true);
  assert.equal(pinFromBirth("2580", b), false);
  assert.equal(pinFromBirth("0503", { d: "5", m: "3", y: "1960" }), true);
});
