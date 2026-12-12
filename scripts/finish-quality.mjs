// Marca a versão de qualidade (título, nome do ícone, fora do Google) e confere que não há ligação ao banco.
import { readFileSync, writeFileSync } from "node:fs";
import { resolve, join } from "node:path";
import { checkSite } from "./site-check.mjs";
const dist = resolve(import.meta.dirname, "..", "dist-qualidade");
const page = join(dist, "index.html");
writeFileSync(page, readFileSync(page, "utf8")
  .replace("<title>", "<title>QUALIDADE • ")
  .replace('content="Portal do Dizimista" />', 'content="Qualidade Capela" />')
  .replace("</head>", '  <meta name="ambiente" content="qualidade" />\n    <meta name="robots" content="noindex,nofollow" />\n  </head>'));
const file = join(dist, "manifest.webmanifest");
const manifest = JSON.parse(readFileSync(file, "utf8"));
writeFileSync(file, JSON.stringify({ ...manifest, name: "QUALIDADE · " + manifest.name, short_name: "Qualidade Capela", theme_color: "#b45309" }, null, 2));
checkSite(dist, "qualidade");
console.log("Qualidade pronta em dist-qualidade, sem ligação ao banco.");
