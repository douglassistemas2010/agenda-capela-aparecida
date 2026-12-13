import test from "node:test";
import assert from "node:assert/strict";
import { accessMessage, cardsHtml, needsPassword } from "../src/access-card.js";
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
