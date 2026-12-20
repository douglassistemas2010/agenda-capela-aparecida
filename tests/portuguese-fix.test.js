import test from "node:test";
import assert from "node:assert/strict";
import { fixPortuguese } from "../src/portuguese-fix.js";

test("título: acento, nome próprio e maiúscula sem ponto final", () => {
  assert.equal(fixPortuguese("terco em honra a nossa senhora aparecida.", { kind: "title" }).text, "Terço em honra a Nossa Senhora Aparecida");
});
test("mensagem: acentos seguros, maiúscula e ponto final", () => {
  const r = fixPortuguese("voce esta convidado ao terco  nossa senhora ,participe conosco");
  assert.equal(r.text, "Você está convidado ao terço Nossa Senhora, participe conosco.");
  assert.equal(r.changed, true);
});
test("não mexe no que está certo nem em horas, números, links e abreviações", () => {
  const ok = "Missa às 19:30, com R$ 1,50 de taxa. Mais em www.capela.com.br/agenda. Fale com a Sra. Maria, etc. e tal.";
  assert.equal(fixPortuguese(ok).text, ok);
  const certo = "Você está convidado.";
  assert.deepEqual(fixPortuguese(certo), { text: certo, changed: false });
});
test("palavras com outro sentido ficam como estão", () => {
  assert.equal(fixPortuguese("ele ate o pao").text, "Ele ate o pão.");
});
test("maiúsculas preservadas e pontuação repetida", () => {
  assert.equal(fixPortuguese("VOCE NAO PODE FALTAR!!!").text, "VOCÊ NÃO PODE FALTAR!");
  assert.equal(fixPortuguese("Venha...e traga amigos").text, "Venha...e traga amigos.");
});
test("\"esta\" só ganha acento antes de particípio claro", () => {
  assert.equal(fixPortuguese("A missa esta marcada. Esta semana tem terço.").text, "A missa está marcada. Esta semana tem terço.");
});
test("vocabulário da capela: acentos, crase antes de horário, nomes sagrados e expressões", () => {
  assert.equal(fixPortuguese("Missa as 19h30, esta convidado todo mundo. Traga sua familia").text, "Missa às 19h30, está convidado todo mundo. Traga sua família.");
  assert.equal(fixPortuguese("porisso venha, afim de rezar com jesus, maria e jose no sagrado coracao").text, "Por isso venha, a fim de rezar com Jesus, Maria e José no Sagrado Coração.");
  assert.equal(fixPortuguese("as criancas vao participar da novena").text, "As crianças vão participar da novena.");
  assert.equal(fixPortuguese("REZE COM JESUS", { kind: "title" }).text, "REZE COM JESUS");
  assert.equal(fixPortuguese("as 2 irmas vieram").text, "As 2 irmãs vieram.");
});
