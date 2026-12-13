// Cartão de acesso do dizimista (12/12/2026): número do carnê + senha provisória + QR Code.
// Sem React: usado pela ficha, pela geração para todos e pelos testes.
const esc = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const br = (iso) => new Date(iso).toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" });
const first = (name) => String(name || "").trim().split(/\s+/)[0] || "";

export function accessMessage({ name, code, pin, until }, link) {
  return `Olá, ${first(name)}! Aqui é da Pastoral do Dízimo da Capela Nossa Senhora Aparecida.\n\n` +
    `Sua senha do Portal do Dizimista:\nNúmero: ${code}\nSenha: ${pin}\n\n` +
    `Como entrar:\n1. Abra: ${link}\n2. Digite a senha acima.\n3. Crie a sua própria senha, com 4 números que só você saiba.\n\n` +
    `Esta senha vale até ${br(until)}. Depois de criar a sua, use sempre a sua.\n\n` +
    "Para ter o app na tela do celular:\nAndroid: menu do navegador (3 pontinhos) e Adicionar à tela inicial.\niPhone: botão Compartilhar e Adicionar à Tela de Início.\n\n" +
    "Não passe sua senha para ninguém. Se precisar de ajuda, responda esta mensagem.";
}

// "vence em 28 dias", "vence amanhã", "vence hoje", pelo calendário de Brasília.
const dayOf = (d) => Date.parse(new Date(d).toLocaleDateString("en-CA", { timeZone: "America/Sao_Paulo" }) + "T12:00:00Z") / 86400000;
export function expiryText(until, now = new Date()) {
  const n = Math.round(dayOf(until) - dayOf(now));
  return n > 1 ? `vence em ${n} dias` : n === 1 ? "vence amanhã" : n === 0 ? "vence hoje" : "venceu";
}

// Quem ainda precisa de senha, conforme a situação devolvida pelo banco.
export const needsPassword = (status) => !status || status === "sem_senha" || status === "provisoria_vencida";

// 8 cartões por folha A4, com linha de corte.
export function cardsHtml(cards, qrs) {
  const card = (c, i) => `<section class="card"><div class="txt">
<p class="top">Capela Nossa Senhora Aparecida</p><h2>${esc(c.name)}</h2>
<p class="row"><span>Número</span><b>${esc(c.code)}</b></p><p class="row"><span>Senha</span><b class="pin">${esc(c.pin)}</b></p>
<p class="how">1. Aponte a câmera para o código e instale o app.<br>2. Abra o app e entre com o número e a senha.<br>3. Crie a sua senha, com 4 números.</p></div>
<div class="qr">${qrs[i]}<small>Vale até ${br(c.until)}</small></div></section>`;
  return `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>Cartões de acesso</title><style>
*{box-sizing:border-box}body{font-family:Arial,sans-serif;color:#152038;margin:0 auto;padding:16px;max-width:210mm}
button{padding:12px 20px;font-size:15px;margin:0 0 8px}.tip{color:#5f6a82;font-size:13px;margin:0 0 16px}
main{display:grid;grid-template-columns:repeat(2,1fr)}
.card{display:flex;gap:4mm;justify-content:space-between;height:67mm;padding:6mm;border:1px dashed #9aa5bd;break-inside:avoid;overflow:hidden}
.txt{min-width:0}.top{margin:0;font-size:10px;color:#5f6a82}h2{margin:1mm 0 3mm;font-size:15px;line-height:1.2;max-height:2.4em;overflow:hidden}
.row{display:flex;align-items:baseline;gap:8px;margin:0 0 1.5mm}.row span{width:15mm;font-size:12px;color:#5f6a82}.row b{font-size:19px}.row .pin{letter-spacing:4px}
.how{margin:3mm 0 0;font-size:11px;line-height:1.5}.qr{flex:none;width:30mm;text-align:center}.qr svg{display:block;width:30mm;height:30mm}.qr small{display:block;margin-top:2mm;font-size:10px;color:#5f6a82}
@page{size:A4;margin:10mm}@media print{body{padding:0}button,.tip{display:none}}</style></head><body>
<button onclick="print()">Imprimir ou salvar em PDF</button><p class="tip">Entregue cada cartão só para a própria pessoa. Cada senha vale uma entrada.</p>
<main>${cards.map(card).join("")}</main></body></html>`;
}

// Abre a folha numa janela nova. A janela abre já no toque do botão (senão o navegador bloqueia).
export async function printCards(cards, linkOf) {
  const w = window.open("", "_blank");
  if (!w) return false;
  const { default: QRCode } = await import("qrcode");
  const qrs = await Promise.all(cards.map((c) => QRCode.toString(linkOf(c.code), { type: "svg", margin: 0 })));
  w.document.write(cardsHtml(cards, qrs));
  w.document.close();
  return true;
}
