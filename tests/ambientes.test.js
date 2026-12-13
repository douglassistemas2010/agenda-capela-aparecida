import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { checkSite, PROJECT_REF } from "../scripts/site-check.mjs";
const site = (html, js, run) => {
  const dir = mkdtempSync(join(tmpdir(), "capela-site-"));
  try { writeFileSync(join(dir, "index.html"), html); writeFileSync(join(dir, "app.js"), js); run(dir); }
  finally { rmSync(dir, { recursive: true, force: true }); }
};
const mark = '<meta name="ambiente" content="qualidade" />';
const bank = `x="https://${PROJECT_REF}.supabase.co"`;
test("qualidade nunca é publicada com ligação ao banco real", () => {
  site(mark, bank, (d) => assert.throws(() => checkSite(d, "qualidade"), /banco real/));
  site(mark, "x=1", (d) => assert.doesNotThrow(() => checkSite(d, "qualidade")));
});
test("um ambiente não é publicado no lugar do outro", () => {
  site("<html>", bank, (d) => assert.doesNotThrow(() => checkSite(d, "producao")));
  site(mark, bank, (d) => assert.throws(() => checkSite(d, "producao"), /qualidade/));
  site("<html>", "x=1", (d) => assert.throws(() => checkSite(d, "producao"), /sem ligação/));
  site("<html>", "x=1", (d) => assert.throws(() => checkSite(d, "qualidade"), /não é da qualidade/));
});
test("teste com dados reais fica só neste computador", () => {
  for (const env of ["qualidade", "producao"])
    site(env === "qualidade" ? mark : "<html>", (env === "producao" ? bank : "") + 'fetch("/__dados-reais.json")', (dir) => assert.throws(() => checkSite(dir, env), /dados reais/));
});
