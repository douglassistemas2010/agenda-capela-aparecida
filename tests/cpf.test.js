import test from "node:test";
import assert from "node:assert/strict";
import { cpfDigits, cpfValid, maskCpf } from "../src/cpf.js";

test("CPF: máscara enquanto digita", () => {
  assert.equal(maskCpf("52998224725"), "529.982.247-25");
  assert.equal(maskCpf("5299"), "529.9");
  assert.equal(maskCpf("529.982.247-25999"), "529.982.247-25");
  assert.equal(cpfDigits("529.982.247-25"), "52998224725");
});

test("CPF: confere dígitos verificadores e recusa repetidos", () => {
  assert.equal(cpfValid("529.982.247-25"), true);
  assert.equal(cpfValid("52998224726"), false);
  assert.equal(cpfValid("11111111111"), false);
  assert.equal(cpfValid("123"), false);
  assert.equal(cpfValid(""), false);
});
