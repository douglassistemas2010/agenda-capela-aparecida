import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { teamLink, officialPath, sitePath } from "../src/environment.js";

test("Painel Dizimista: entrada da equipe, sem vazar para o link do dizimista", () => {
  assert.ok(teamLink("", "/agenda-capela-aparecida/painel.html"));
  assert.ok(teamLink("?equipe", "/agenda-capela-aparecida/index.html"));
  assert.ok(!teamLink("", "/agenda-capela-aparecida/"));
  assert.equal(officialPath("/agenda-capela-aparecida/qualidade/painel.html"), "/agenda-capela-aparecida/");
  assert.equal(sitePath("/agenda-capela-aparecida/qualidade/painel.html", true), "/agenda-capela-aparecida/qualidade/");
});
test("Painel Dizimista tem nome, manifesto e ícone próprios no iPhone", () => {
  const page = readFileSync("painel.html", "utf8");
  const manifest = JSON.parse(readFileSync("public/painel.webmanifest", "utf8"));
  assert.match(page, /apple-mobile-web-app-title" content="Painel Dizimista"/);
  assert.match(page, /painel\.webmanifest/);
  assert.equal(manifest.start_url, "./painel.html");
  assert.notEqual(manifest.id, JSON.parse(readFileSync("public/manifest.webmanifest", "utf8")).id);
});
