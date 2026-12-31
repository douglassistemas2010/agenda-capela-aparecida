// Marca a versão de qualidade (título, nome do ícone, fora do Google) e confere o pacote.
import { readFileSync, writeFileSync } from "node:fs";
import { resolve, join } from "node:path";
import { checkSite } from "./site-check.mjs";
const dist = resolve(import.meta.dirname, "..", "dist-qualidade");
for (const page of ["index.html", "instalar.html", "painel.html"].map((f) => join(dist, f))) writeFileSync(page, readFileSync(page, "utf8")
  .replace("<title>", "<title>QUALIDADE • ")
  .replaceAll('content="Portal do Dizimista" />', 'content="Qualidade Capela" />')
  .replaceAll('content="Painel Dizimista" />', 'content="Painel Qualidade" />')
  .replace("</head>", '  <meta name="ambiente" content="qualidade" />\n    <meta name="robots" content="noindex,nofollow" />\n  </head>'));
// Identificador próprio: com o mesmo da produção, o Android trataria os dois como um app só.
const file = join(dist, "manifest.webmanifest");
const manifest = JSON.parse(readFileSync(file, "utf8"));
writeFileSync(file, JSON.stringify({ ...manifest, id: manifest.id + "qualidade/", name: "QUALIDADE · " + manifest.name, short_name: "Qualidade Capela", theme_color: "#b45309" }, null, 2));
const painelFile = join(dist, "painel.webmanifest");
const painel = JSON.parse(readFileSync(painelFile, "utf8"));
writeFileSync(painelFile, JSON.stringify({ ...painel, id: painel.id + "qualidade/", name: "QUALIDADE · " + painel.name, short_name: "Painel Qualidade", theme_color: "#b45309" }, null, 2));
checkSite(dist, "qualidade");
console.log("Qualidade pronta em dist-qualidade (login, banco próprio e dados fictícios).");
