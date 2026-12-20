import test from "node:test";
import assert from "node:assert/strict";
import { adoption, daysSince, platformOf, registerAppUse, sinceText } from "../src/app-adoption.js";

const today = "2026-12-20";
const ago = (d) => new Date(Date.parse("2026-12-20T15:00:00Z") - d * 86400000).toISOString();

test("situação no app: ativo até 30 dias, parado depois, não entrou, sem acesso", () => {
  assert.equal(adoption({ last_seen: ago(0), tem_conta: true, senha: "com_pin" }, today), "ativo");
  assert.equal(adoption({ last_seen: ago(30), tem_conta: true, senha: "com_pin" }, today), "ativo");
  assert.equal(adoption({ last_seen: ago(31), tem_conta: true, senha: "com_pin" }, today), "parado");
  assert.equal(adoption({ last_seen: null, tem_conta: false, senha: "provisoria" }, today), "nao_entrou");
  assert.equal(adoption({ last_seen: null, tem_conta: false, senha: "provisoria_vencida" }, today), "nao_entrou");
  assert.equal(adoption({ last_seen: null, tem_conta: false, senha: "sem_senha" }, today), "sem_acesso");
  assert.equal(adoption(undefined, today), "sem_acesso");
});
test("texto do último acesso", () => {
  assert.equal(sinceText(ago(0), today), "hoje");
  assert.equal(sinceText(ago(1), today), "ontem");
  assert.equal(sinceText(ago(12), today), "há 12 dias");
  assert.equal(sinceText(ago(45), today), "há 1 mês");
  assert.equal(sinceText(ago(100), today), "há 3 meses");
  assert.equal(sinceText(ago(400), today), "há mais de 1 ano");
  assert.equal(sinceText(null, today), "nunca abriu");
  assert.equal(daysSince(ago(5), today), 5);
});
test("aparelho: só o tipo", () => {
  assert.equal(platformOf({ ua: "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X)" }), "ios");
  assert.equal(platformOf({ ua: "Mozilla/5.0 (Macintosh; Intel Mac OS X)", touch: 5 }), "ios");
  assert.equal(platformOf({ ua: "Mozilla/5.0 (Linux; Android 14; POCO X7)" }), "android");
  assert.equal(platformOf({ ua: "Mozilla/5.0 (Windows NT 10.0; Win64; x64)" }), "computador");
});
test("registro de uso: manda só instalado e aparelho; erro nunca estoura", async () => {
  const calls = [];
  await registerAppUse({ rpc: async (n, a) => calls.push([n, a]) }, { ua: "Android", installed: true });
  assert.deepEqual(calls, [["app_uso_registrar", { p_instalado: true, p_plataforma: "android" }]]);
  await registerAppUse({ rpc: async () => calls.push("outra") }, {}); // dentro dos 30 minutos: não repete
  assert.equal(calls.length, 1);
});
