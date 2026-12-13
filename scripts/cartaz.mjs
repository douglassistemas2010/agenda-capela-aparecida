// Cartaz A4 com o QR Code de instalação, em PDF pronto para imprimir (pasta cartaz/, fora do Git).
//   npm run cartaz → CARTAZ-OFICIAL.pdf (link da produção) e CARTAZ-TESTE.pdf (link da qualidade)
// Usa o Edge já instalado no Windows para gerar o PDF.
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { build } from "vite";
import QRCode from "qrcode";
const root = resolve(import.meta.dirname, ".."), out = join(root, "cartaz");
const SITE = "https://douglassistemas2010.github.io/agenda-capela-aparecida/";
const edge = ["C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe", "C:/Program Files/Microsoft/Edge/Application/msedge.exe"].find(existsSync);
if (!edge) throw Error("Microsoft Edge não encontrado.");
const temp = mkdtempSync(join(tmpdir(), "capela-cartaz-"));
try {
  // O vitral é o mesmo da entrada do app (src/ChapelScene.jsx).
  writeFileSync(join(temp, "vitral.mjs"), `import { createElement } from "react";import { renderToStaticMarkup } from "react-dom/server";import { StainedGlass } from ${JSON.stringify(join(root, "src/ChapelScene.jsx").replaceAll("\\", "/"))};export const svg = renderToStaticMarkup(createElement(StainedGlass));`);
  await build({ root, configFile: false, logLevel: "error", publicDir: false, resolve: { alias: { "react-dom/server": join(root, "node_modules/react-dom/server.node.js"), react: join(root, "node_modules/react") } }, ssr: { noExternal: true }, build: { ssr: join(temp, "vitral.mjs"), outDir: join(temp, "out"), emptyOutDir: true, rollupOptions: { output: { entryFileNames: "vitral.mjs" } } } });
  const { svg } = await import(pathToFileURL(join(temp, "out/vitral.mjs")).href);
  const icon = "data:image/png;base64," + readFileSync(join(root, "public/icon-512.png")).toString("base64");
  const share = '<svg class="i" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8"/><path d="m16 6-4-4-4 4"/><path d="M12 2v13"/></svg>';
  const page = (qr, test) => `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>Cartaz: instale o app da capela</title><style>
@page{size:A4;margin:0}*{box-sizing:border-box}html{-webkit-print-color-adjust:exact;print-color-adjust:exact}
body{margin:0;width:210mm;height:296.5mm;overflow:hidden;font-family:"Segoe UI",Arial,sans-serif;color:#152038;background:#fff}
.top{position:relative;display:flex;align-items:center;gap:12mm;height:96mm;padding:0 16mm;background:radial-gradient(80mm 80mm at 45mm 48mm,#2459a8,#0f2958 75%,#0b1f45);color:#fff}
.glass{flex:none;width:53mm}.glass svg{display:block;width:100%;height:auto}
.top p{margin:0;font-size:15pt;line-height:1.35}.top .k{color:#f3dc9d;font-weight:700}
h1{margin:3mm 0 5mm;font-size:38pt;line-height:1.04;letter-spacing:-.02em;text-wrap:balance}
.mid{display:flex;align-items:center;gap:12mm;padding:10mm 16mm 9mm}
.qr{flex:none;width:76mm;height:76mm}.qr svg{display:block;width:100%;height:100%}
.mid h2{margin:0 0 4mm;color:#0f2958;font-size:25pt;line-height:1.12;text-wrap:balance}.mid p{margin:0;font-size:15pt;line-height:1.4}
.app{display:flex;align-items:center;gap:4mm;margin-top:6mm}.app img{width:19mm;height:19mm;border-radius:4.5mm}.app span{font-size:13pt;line-height:1.3}
.how{display:grid;grid-template-columns:1fr 1fr;gap:8mm;margin:0 16mm}
.how section{padding:6mm 7mm;border-radius:5mm;background:#eef2fa}.how h3{margin:0 0 3mm;color:#0f2958;font-size:18pt}
ol{margin:0;padding:0;list-style:none;counter-reset:n}li{position:relative;padding-left:9mm;margin-top:2.6mm;font-size:13pt;line-height:1.35;counter-increment:n}
li::before{content:counter(n);position:absolute;left:0;top:.2mm;width:6mm;height:6mm;border-radius:50%;background:#0f2958;color:#fff;font-size:10.5pt;font-weight:700;line-height:6mm;text-align:center}
.i{width:4.6mm;height:4.6mm;vertical-align:-.8mm;color:#0a66d8}
.foot{margin:7mm 16mm 0;font-size:13pt;line-height:1.4;text-align:center}
.test{position:absolute;top:6mm;right:6mm;padding:1.5mm 5mm;border-radius:99mm;background:#b45309;font-size:12pt;font-weight:700}
</style></head><body>
<div class="top">${test ? '<span class="test">TESTE: não colocar no mural</span>' : ""}<div class="glass">${svg}</div><div><p class="k">Capela Nossa Senhora Aparecida</p><h1>A capela no seu celular</h1><p>Seu dízimo, as celebrações e os avisos da comunidade em um só lugar.</p></div></div>
<div class="mid"><div class="qr">${qr}</div><div><h2>Aponte a câmera e instale</h2><p>É grátis e não precisa de loja de aplicativos. Funciona no iPhone e no Android.</p><div class="app"><img src="${icon}" alt=""><span>Depois, procure este ícone<br>na tela do seu celular.</span></div></div></div>
<div class="how"><section><h3>iPhone</h3><ol><li>Toque em <b>Compartilhar</b> ${share}. Se não aparecer, toque antes nos três pontinhos.</li><li>Toque em <b>Adicionar à Tela de Início</b>.</li><li>Toque em <b>Adicionar</b>.</li></ol></section>
<section><h3>Android</h3><ol><li>Toque em <b>Instalar o app</b>.</li><li>Confirme em <b>Instalar</b>.</li><li>Abra pelo ícone da capela.</li></ol></section></div>
<p class="foot">Para entrar, use o número do seu carnê e a sua senha.<br>Ainda não tem a senha? Fale com a <b>Pastoral do Dízimo</b>.</p>
</body></html>`;
  mkdirSync(out, { recursive: true });
  for (const [name, url, test] of [["CARTAZ-OFICIAL", SITE + "?instalar", false], ["CARTAZ-TESTE", SITE + "qualidade/?instalar", true]]) {
    const qr = await QRCode.toString(url, { type: "svg", margin: 0, errorCorrectionLevel: "Q", color: { dark: "#0f2958" } });
    const html = join(temp, name + ".html"), pdf = join(out, name + ".pdf");
    writeFileSync(html, page(qr, test));
    rmSync(pdf, { force: true });
    execFileSync(edge, ["--headless=new", "--disable-gpu", "--no-first-run", "--user-data-dir=" + join(temp, "edge"), "--no-pdf-header-footer", "--print-to-pdf=" + pdf, pathToFileURL(html).href], { stdio: "ignore", timeout: 60000 });
    if (!existsSync(pdf)) throw Error("O PDF não foi gerado: " + name);
    console.log(pdf + " → " + url);
  }
} finally { rmSync(temp, { recursive: true, force: true, maxRetries: 10, retryDelay: 300 }); }
