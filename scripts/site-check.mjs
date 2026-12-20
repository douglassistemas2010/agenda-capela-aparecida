// Confere se a pasta compilada é mesmo do ambiente pedido.
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
// Cada ambiente tem o seu banco (20/12/2026). Um pacote com o banco do outro nunca é publicado.
export const BANKS = { producao: "eaxmgxoprvyfxnbbyize", qualidade: "chnebivdbwabitgvmkat" };
const texts = (dir) =>
  readdirSync(dir, { recursive: true, withFileTypes: true })
    .filter((f) => f.isFile() && /\.(js|html|webmanifest|css)$/.test(f.name))
    .map((f) => readFileSync(join(f.parentPath, f.name), "utf8"));
export function checkSite(dir, env) {
  const all = texts(dir);
  const has = (ref) => all.some((t) => t.includes(ref));
  const isQuality = readFileSync(join(dir, "index.html"), "utf8").includes('name="ambiente" content="qualidade"');
  if (env === "qualidade" && !isQuality) throw Error("A pasta não é da qualidade. Publicação cancelada.");
  if (env === "producao" && isQuality) throw Error("A pasta é da qualidade, não da produção. Publicação cancelada.");
  if (!existsSync(join(dir, "instalar.html"))) throw Error("Falta a página instalar.html, usada pelos QR Codes impressos. Publicação cancelada.");
  if (has(BANKS[env === "qualidade" ? "producao" : "qualidade"])) throw Error(`O pacote de ${env} está ligado ao banco do outro ambiente. Publicação cancelada.`);
  if (!has(BANKS[env])) throw Error("Pacote sem ligação ao banco (confira o .env; o exemplo fictício não é publicado). Publicação cancelada.");
  // Dados das pessoas só vêm do banco, depois do login: nunca dentro dos arquivos do site, que são públicos.
  if (all.some((t) => t.includes("__dados-reais") || /(?!000\.000)\d{3}\.\d{3}\.\d{3}-\d{2}/.test(t))) throw Error("Pacote com dados de pessoas. Publicação cancelada.");
}
