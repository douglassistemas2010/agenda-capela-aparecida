// Confere se a pasta compilada é mesmo do ambiente pedido.
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
export const PROJECT_REF = "eaxmgxoprvyfxnbbyize";
const texts = (dir) =>
  readdirSync(dir, { recursive: true, withFileTypes: true })
    .filter((f) => f.isFile() && /\.(js|html|webmanifest|css)$/.test(f.name))
    .map((f) => readFileSync(join(f.parentPath, f.name), "utf8"));
export function checkSite(dir, env) {
  const all = texts(dir);
  const hasBank = all.some((t) => t.includes(PROJECT_REF) || t.includes("sb_publishable_"));
  const isQuality = readFileSync(join(dir, "index.html"), "utf8").includes('name="ambiente" content="qualidade"');
  if (env === "qualidade" && !isQuality) throw Error("A pasta não é da qualidade. Publicação cancelada.");
  if (env === "producao" && isQuality) throw Error("A pasta é da qualidade, não da produção. Publicação cancelada.");
  if (!existsSync(join(dir, "instalar.html"))) throw Error("Falta a página instalar.html, usada pelos QR Codes impressos. Publicação cancelada.");
  if (!hasBank) throw Error("Pacote sem ligação ao banco (confira o .env; o exemplo fictício não é publicado). Publicação cancelada.");
  // Dados das pessoas só vêm do banco, depois do login: nunca dentro dos arquivos do site, que são públicos.
  if (all.some((t) => t.includes("__dados-reais") || /(?!000\.000)\d{3}\.\d{3}\.\d{3}-\d{2}/.test(t))) throw Error("Pacote com dados de pessoas. Publicação cancelada.");
}
