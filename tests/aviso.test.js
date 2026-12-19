import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { avisoTom, avisoTempo, avisoTexto, erroDeRede, saudacao } from "../src/aviso.js";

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

test("falha nunca aparece como sucesso", () => {
  for (const t of ["Já existe uma reserva neste horário. Escolha outro intervalo.", "Este horário acabou de ser reservado por outra pessoa.", "Este mês já está fechado.",
    "Os valores mudaram enquanto você conferia. Atualize a tela e confira de novo.", "Sem permissão para fechar o mês.", "Somente a equipe pode reabrir o mês.", "Dizimista não encontrado", "Acesso negado"])
    assert.equal(avisoTom(t), "erro", t);
  assert.equal(avisoTom("Nenhuma devolução confirmada neste mês.", "erro"), "erro"); // quem chama manda no tom
  for (const t of ["Meta de dezembro salva.", "Maria: R$ 75,00 · Balcão dízimo guardado no aparelho até a internet voltar.", "2 lançamento(s) guardado(s) sem internet foram enviados.", "dezembro/2026 fechado."])
    assert.equal(avisoTom(t), "ok", t);
});

test("erro técnico em inglês vira frase simples", () => {
  assert.match(avisoTexto("TypeError: Failed to fetch"), /^Sem internet/);
  assert.equal(avisoTom(avisoTexto("TypeError: Failed to fetch")), "erro");
  assert.match(avisoTexto("Não foi possível lançar: TypeError: Failed to fetch"), /^Não foi possível lançar\. Sem internet/);
  assert.match(avisoTexto('new row violates row-level security policy for table "x"'), /não permite/);
  assert.match(avisoTexto('duplicate key value violates unique constraint "y"'), /já existe/);
  assert.match(avisoTexto("Could not find the table 'public.x' in the schema cache"), /Não foi possível concluir/);
  assert.equal(avisoTexto("Este mês já está fechado."), "Este mês já está fechado.");
  assert.equal(avisoTexto(null), "");
  assert.equal(erroDeRede({ name: "AuthRetryableFetchError", message: "{}" }), true);
  assert.equal(erroDeRede({ message: "Invalid Refresh Token" }), false);
  assert.equal(erroDeRede(null), false);
});

test("toda mensagem vinda de erro do banco é mostrada como erro", () => {
  const dir = new URL("../src/", import.meta.url);
  for (const f of readdirSync(dir).filter((n) => n.endsWith(".jsx")))
    assert.doesNotMatch(readFileSync(new URL(f, dir), "utf8"), /notify\((error|err|e)\.message\)/, f);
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
