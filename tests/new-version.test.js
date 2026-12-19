import test from "node:test";
import assert from "node:assert/strict";
import { isStaleChunkError, reloadForNewVersion } from "../src/new-version.js";

const memory = () => { const m = new Map(); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v) }; };

test("reconhece pacote antigo que sumiu depois de publicar (Chrome, Safari, Firefox)", () => {
  assert.ok(isStaleChunkError(new TypeError("Failed to fetch dynamically imported module: https://x/assets/a.js")));
  assert.ok(isStaleChunkError(new TypeError("Importing a module script failed.")));
  assert.ok(isStaleChunkError("error loading dynamically imported module"));
  assert.ok(!isStaleChunkError(new Error("Usuário ou senha não conferem")));
});

test("recarrega uma vez e nunca entra em ciclo de recarregar", () => {
  const store = memory(); let reloads = 0; const reload = () => reloads++;
  assert.equal(reloadForNewVersion(1_000_000, store, reload), true);
  assert.equal(reloadForNewVersion(1_010_000, store, reload), false); // 10 s depois: não repete
  assert.equal(reloadForNewVersion(1_040_000, store, reload), true); // passou a trava de 30 s
  assert.equal(reloads, 2);
});
