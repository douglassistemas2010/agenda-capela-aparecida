import test from "node:test";
import assert from "node:assert/strict";
import { digits, isoDate, maskPhone } from "../src/fiel-entrada.js";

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


test("endereço: separa rua, número e bairro e junta de novo", async () => {
  const { splitAddress, joinAddress } = await import("../src/fiel-entrada.js");
  assert.deepEqual(splitAddress("Rua das Flores, 370"), { rua: "Rua das Flores", numero: "370", bairro: "" });
  assert.deepEqual(splitAddress("Av Brasil 1248"), { rua: "Av Brasil", numero: "1248", bairro: "" });
  assert.deepEqual(splitAddress("Rua Ipê, S/N"), { rua: "Rua Ipê", numero: "S/N", bairro: "" });
  assert.deepEqual(splitAddress("Rua Ipê, 12 - Bairro União"), { rua: "Rua Ipê", numero: "12", bairro: "Bairro União" });
  assert.deepEqual(splitAddress("Chácara São José"), { rua: "Chácara São José", numero: "", bairro: "" });
  assert.deepEqual(splitAddress(null), { rua: "", numero: "", bairro: "" });
  assert.equal(joinAddress({ rua: "Rua Ipê", numero: "12", bairro: "União" }), "Rua Ipê, 12 - União");
  assert.equal(joinAddress({ rua: "Rua Ipê", numero: "", bairro: "" }), "Rua Ipê");
  assert.equal(joinAddress({ rua: " ", numero: "", bairro: "" }), "");
});

test("ajuda no WhatsApp: mensagem com motivo, nome e envelope quando houver", async () => {
  const { helpMessage } = await import("../src/fiel-entrada.js");
  assert.equal(
    helpMessage({ reason: "Esqueci minha senha", firstName: "Maria", envelope: "1762" }),
    "Olá, Pastoral do Dízimo! Preciso de ajuda no Portal do Dizimista.\nMotivo: Esqueci minha senha\nNome: Maria\nDizimista nº 1762\nPode me orientar, por favor? 🙏",
  );
  assert.equal(
    helpMessage({ reason: "Tenho uma dúvida" }),
    "Olá, Pastoral do Dízimo! Preciso de ajuda no Portal do Dizimista.\nMotivo: Tenho uma dúvida\nPode me orientar, por favor? 🙏",
  );
});
