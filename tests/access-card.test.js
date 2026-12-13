import test from "node:test";
import assert from "node:assert/strict";
import { accessMessage, cardsHtml, expiryText, needsPassword } from "../src/access-card.js";
const card = { name: "Maria <b>Teste</b>", code: "1234", pin: "8052", until: "2027-01-11T15:00:00Z" };
test("cartão de acesso: número, senha, validade e nome sem HTML", () => {
  const html = cardsHtml([card, { ...card, name: "João", pin: "0417" }], ["<svg>a</svg>", "<svg>b</svg>"]);
  assert.equal(html.split('class="card"').length - 1, 2);
  assert.ok(html.includes("8052") && html.includes("0417") && html.includes("11/01/2027"));
  assert.ok(!html.includes("<b>Teste</b>"));
});
test("mensagem do WhatsApp traz número, senha e aviso de criar a própria", () => {
  const m = accessMessage({ ...card, name: "Maria Teste" }, "https://x/?numero=1234");
  for (const t of ["Olá, Maria!", "Número: 1234", "Senha: 8052", "?numero=1234", "sua própria senha", "Como entrar", "Tela de Início"]) assert.ok(m.includes(t), t);
});
test("gerar para todos: só quem está sem senha ou com senha vencida", () => {
  assert.deepEqual([undefined, "sem_senha", "provisoria_vencida", "provisoria", "com_pin"].map(needsPassword), [true, true, true, false, false]);
});
test("quantos dias faltam para a senha vencer, pelo calendário", () => {
  const now = new Date("2026-12-12T23:30:00-03:00");
  assert.equal(expiryText("2027-01-11T23:30:00-03:00", now), "vence em 30 dias");
  assert.equal(expiryText("2026-12-13T00:10:00-03:00", now), "vence amanhã");
  assert.equal(expiryText("2026-12-12T23:59:00-03:00", now), "vence hoje");
  assert.equal(expiryText("2026-12-10T10:00:00-03:00", now), "venceu");
});
