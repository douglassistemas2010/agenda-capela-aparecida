import test from "node:test";
import assert from "node:assert/strict";
import { hideCpf } from "../src/cpf.js";
import { startMonths } from "../src/tithe-month.js";
import { loadMyProfile } from "../src/my-profile.js";

test("CPF aparece só com o miolo", () => {
  assert.equal(hideCpf("529.982.247-25"), "•••.982.247-••");
  assert.equal(hideCpf("52998224725"), "•••.982.247-••");
  assert.equal(hideCpf(null), "");
  assert.equal(hideCpf("123"), "");
});

test("Lançamento rápido nunca marca mês antigo sozinho", () => {
  assert.deepEqual(startMonths("2026-12", () => "aberto"), ["2026-12"]);
  assert.deepEqual(startMonths("2026-12", (c) => (c === "2026-12" ? "pago" : "aberto")), []);
  assert.deepEqual(startMonths("2026-12", (c) => (c === "2026-12" ? "conferencia" : "aberto")), []);
});

test("Meus dados: usa a função nova; sem ela, esconde o CPF no aparelho", async () => {
  const db = (map) => ({ rpc: async (n) => map[n] || { error: { code: "PGRST202" } } });
  const novo = { data: { name: "A", cpf: "•••.982.247-••" }, error: null };
  assert.equal((await loadMyProfile(db({ my_profile_view: novo }))).cpf, "•••.982.247-••");
  assert.equal((await loadMyProfile(db({ my_profile: { data: { name: "A", cpf: "52998224725" } } }))).cpf, "•••.982.247-••");
  assert.equal(await loadMyProfile(db({})), null);
  assert.equal(await loadMyProfile(db({ my_profile_view: { data: null, error: null } })), null);
});
