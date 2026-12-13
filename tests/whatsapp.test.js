import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { TEST_WHATSAPP, waNumber, waLink, thanksMessage, monthStatus, monthLabel } from "../src/whatsapp.js";

test("número do WhatsApp: com DDD vira 55..., sem DDD não chama", () => {
  assert.equal(waNumber("(44) 99876-5432"), "5544998765432");
  assert.equal(waNumber("+55 44 99876-5432"), "5544998765432");
  assert.equal(waNumber("044 3649-1234"), "554436491234");
  assert.equal(waNumber("99876-5432"), null);
  assert.equal(waNumber(""), null);
  assert.equal(waLink("98765432", "oi"), null);
  assert.ok(waLink("44998765432", "Olá!").startsWith("https://wa.me/5544998765432?text=Ol%C3%A1"));
});

test("fora da produção a mensagem nunca vai para o dizimista, só para o Douglas", () => {
  const l = waLink("44998765432", "Sua senha é 1234", true);
  assert.ok(l.startsWith(`https://wa.me/${TEST_WHATSAPP}?text=`));
  assert.ok(!l.includes("998765432"));
  assert.match(decodeURIComponent(l), /\[TESTE\].*final 5432\.\n\nSua senha é 1234/);
  assert.equal(waLink("98765432", "oi", true), null);
});

test("todo WhatsApp com destinatário passa por waLink (sem número montado à mão)", () => {
  for (const f of readdirSync("src").filter((x) => /\.jsx?$/.test(x) && x !== "whatsapp.js"))
    assert.doesNotMatch(readFileSync("src/" + f, "utf8"), /(wa\.me\/|api\.whatsapp\.com\/send\?phone=)(?!\?text=|5544999186911)/, f);
});

test("mensagem de agradecimento por tipo", () => {
  const m = thanksMessage({ name: "Maria Aparecida", kind: "Dízimo", amount: 50, competence: "2026-11" });
  assert.match(m, /Olá, Maria!/);
  assert.match(m, /seu dízimo de novembro\/2026/);
  assert.match(m, /R\$\s?50,00/);
  assert.match(thanksMessage({ name: "José", kind: "Oferta", amount: 10 }), /sua oferta/);
  assert.equal(monthLabel("2026-01"), "janeiro/2026");
});

test("situação do dízimo do mês", () => {
  const pays = [
    { parishioner_id: "a", kind: "Dízimo", competence: "2026-11", status: "Pendente" },
    { parishioner_id: "a", kind: "Dízimo", competence: "2026-11", status: "Confirmado" },
    { parishioner_id: "b", kind: "Dízimo", competence: "2026-11", status: "Pendente" },
    { parishioner_id: "c", kind: "Oferta", competence: "2026-11", status: "Confirmado" },
    { parishioner_id: "d", kind: "Dízimo", competence: "2026-10", status: "Confirmado" },
  ];
  assert.equal(monthStatus(pays, "a", "2026-11"), "pago");
  assert.equal(monthStatus(pays, "b", "2026-11"), "conferencia");
  assert.equal(monthStatus(pays, "c", "2026-11"), "aberto");
  assert.equal(monthStatus(pays, "d", "2026-11"), "aberto");
});
