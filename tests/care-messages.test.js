import test from "node:test";
import assert from "node:assert/strict";
import { CARE_MESSAGES, careMessage, firstName } from "../src/care-messages.js";

test("cuidar de perto: 3 mensagens, com nome, versículo e o próprio link", () => {
  assert.equal(CARE_MESSAGES.length, 3);
  for (const m of CARE_MESSAGES) {
    const t = m.text("Maria");
    assert.ok(t.startsWith("Olá, Maria!"), m.id);
    assert.ok(t.includes(m.url), m.id);
    assert.ok(t.includes(m.verse), m.id);
    assert.ok(m.url.startsWith("https://"), m.id);
  }
});

test("cuidar de perto: nunca cobra nem fala em pagar", () => {
  for (const m of CARE_MESSAGES) {
    const t = m.text("Maria").toLowerCase();
    for (const w of ["pagar", "pagamento", "atrasad", "em aberto", "débito", "dívida", "cobran"]) assert.ok(!t.includes(w), `${m.id}: ${w}`);
  }
});

test("cuidar de perto: escolha desconhecida volta para a primeira e primeiro nome", () => {
  assert.equal(careMessage("nada").id, "gratidao");
  assert.equal(firstName("  Maria da Silva "), "Maria");
});
