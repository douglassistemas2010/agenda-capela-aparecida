// Confere se a pasta compilada é mesmo do ambiente pedido.
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
export const PROJECT_REF = "eaxmgxoprvyfxnbbyize";
const texts = (dir) =>
  readdirSync(dir, { recursive: true, withFileTypes: true })
    .filter((f) => f.isFile() && /\.(js|html|webmanifest|css)$/.test(f.name))
    .map((f) => readFileSync(join(f.parentPath, f.name), "utf8"));
export function checkSite(dir, env) {
  const all = texts(dir);
  const hasBank = all.some((t) => t.includes(PROJECT_REF) || t.includes("sb_publishable_"));
  // O teste com dados reais é só local (npm run testar:reais); nada dele pode ir para um site.
  if (all.some((t) => t.includes("__dados-reais"))) throw Error("Pacote com o modo de dados reais. Publicação cancelada.");
  const isQuality = readFileSync(join(dir, "index.html"), "utf8").includes('name="ambiente" content="qualidade"');
  if (env === "qualidade" && hasBank) throw Error("QUALIDADE com ligação ao banco real. Publicação cancelada.");
  if (env === "qualidade" && !isQuality) throw Error("A pasta não é da qualidade. Publicação cancelada.");
  if (env === "producao" && isQuality) throw Error("A pasta é da qualidade, não da produção. Publicação cancelada.");
  if (env === "producao" && !hasBank) throw Error("PRODUÇÃO sem ligação ao banco (confira o .env). Publicação cancelada.");
}
