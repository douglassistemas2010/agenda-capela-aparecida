import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { authKey, officialPath, teamLink } from "../src/environment.js";
import { checkSite, PROJECT_REF } from "../scripts/site-check.mjs";
const site = (html, js, run) => {
  const dir = mkdtempSync(join(tmpdir(), "capela-site-"));
  try { writeFileSync(join(dir, "index.html"), html); writeFileSync(join(dir, "instalar.html"), ""); writeFileSync(join(dir, "app.js"), js); run(dir); }
  finally { rmSync(dir, { recursive: true, force: true }); }
};
const mark = '<meta name="ambiente" content="qualidade" />';
const bank = `x="https://${PROJECT_REF}.supabase.co"`;
test("um ambiente não é publicado no lugar do outro, nem sem o banco", () => {
  site("<html>", bank, (d) => assert.doesNotThrow(() => checkSite(d, "producao")));
  site(mark, bank, (d) => assert.doesNotThrow(() => checkSite(d, "qualidade")));
  site(mark, bank, (d) => assert.throws(() => checkSite(d, "producao"), /qualidade/));
  site("<html>", bank, (d) => assert.throws(() => checkSite(d, "qualidade"), /não é da qualidade/));
  site("<html>", "x=1", (d) => assert.throws(() => checkSite(d, "producao"), /sem ligação/));
  site(mark, "x=1", (d) => assert.throws(() => checkSite(d, "qualidade"), /sem ligação/));
});
test("a página dos QR Codes impressos não pode faltar na publicação", () => {
  site("<html>", bank, (d) => { rmSync(join(d, "instalar.html")); assert.throws(() => checkSite(d, "producao"), /instalar\.html/); });
});
test("dados de pessoas nunca vão dentro dos arquivos do site", () => {
  for (const [env, html] of [["qualidade", mark], ["producao", "<html>"]])
    site(html, bank + ';cpf="111.222.333-44"', (d) => assert.throws(() => checkSite(d, env), /dados de pessoas/));
});
test("mensagens enviadas da Qualidade levam o link oficial", () => {
  assert.equal(officialPath("/agenda-capela-aparecida/qualidade/"), "/agenda-capela-aparecida/");
  assert.equal(officialPath("/agenda-capela-aparecida/qualidade/index.html"), "/agenda-capela-aparecida/");
  assert.equal(officialPath("/agenda-capela-aparecida/"), "/agenda-capela-aparecida/");
  // Mensagens e cartões feitos no portal da equipe (index.html?equipe) também levam o link do dizimista.
  assert.equal(officialPath("/agenda-capela-aparecida/index.html"), "/agenda-capela-aparecida/");
});
test("portal da equipe: só com ?equipe, e cada ícone guarda o seu login", () => {
  assert.equal(teamLink("?equipe"), true);
  for (const s of ["", "?numero=9999", "?instalar", "?visao=equipe", undefined]) assert.equal(teamLink(s), false);
  const keys = [[false, false], [false, true], [true, false], [true, true]].map(([q, t]) => authKey(q, t));
  assert.equal(new Set(keys).size, 4);
  // Quem já está logado hoje não pode ser desconectado pela atualização.
  assert.equal(keys[0], undefined);
  assert.equal(keys[2], "capela-qualidade-auth");
});
