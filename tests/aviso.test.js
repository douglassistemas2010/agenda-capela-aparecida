import test from "node:test";
import assert from "node:assert/strict";
import { avisoTom, avisoTempo, saudacao } from "../src/aviso.js";

test("tom do aviso vem do texto", () => {
  assert.equal(avisoTom("Cadastro salvo."), "ok");
  assert.equal(avisoTom("Recebimento confirmado."), "ok");
  assert.equal(avisoTom("Senha criada! Bem-vindo ao portal."), "ok");
  assert.equal(avisoTom("Não foi possível salvar a senha padrão."), "erro");
  assert.equal(avisoTom("Usuário ou senha não conferem."), "erro");
  assert.equal(avisoTom("CPF inválido. Confira os 11 números."), "erro");
  assert.equal(avisoTom("Conecte-se à internet para entrar."), "erro");
  assert.equal(avisoTom("Digite o valor."), "atencao");
  assert.equal(avisoTom("Escolha ao menos um mês."), "atencao");
  assert.equal(avisoTom("Confira seu e-mail para recuperar o acesso."), "info");
  assert.equal(avisoTom("Confira a data (não pode ser futura)."), "erro");
  assert.equal(avisoTom("Modo análise: somente visualização, nada foi gravado."), "info");
});

test("sucesso some antes do erro; texto longo fica mais", () => {
  assert.ok(avisoTempo("Cadastro salvo.") < avisoTempo("Não foi possível. Tente de novo."));
  assert.ok(avisoTempo("x".repeat(200)) > avisoTempo("Cadastro salvo."));
  assert.ok(avisoTempo("x".repeat(2000)) <= 9000);
});

test("saudação pela hora", () => {
  assert.equal(saudacao(8), "Bom dia");
  assert.equal(saudacao(14), "Boa tarde");
  assert.equal(saudacao(22), "Boa noite");
  assert.equal(saudacao(2), "Boa noite");
  assert.equal(saudacao(5), "Bom dia");
  assert.equal(saudacao(12), "Boa tarde");
  assert.equal(saudacao(18), "Boa noite");
});
