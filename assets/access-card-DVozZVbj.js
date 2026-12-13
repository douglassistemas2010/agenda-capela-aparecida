const __vite__mapDeps=(i,m=__vite__mapDeps,d=(m.f||(m.f=["./browser-Duu7VnRf.js","./index-2HkFJ_YZ.js","./index-CEZHZcD8.css"])))=>i.map(i=>d[i]);
import{_ as m}from"./index-2HkFJ_YZ.js";const s=a=>String(a??"").replace(/[&<>"']/g,n=>`&#${n.charCodeAt(0)};`),r=a=>new Date(a).toLocaleDateString("pt-BR",{timeZone:"America/Sao_Paulo"}),d=a=>String(a||"").trim().split(/\s+/)[0]||"";function h({name:a,code:n,pin:i,until:e},o){return`Olá, ${d(a)}! Aqui é da Pastoral do Dízimo da Capela Nossa Senhora Aparecida.

Sua senha do Portal do Dizimista:
Número: ${n}
Senha: ${i}

Como entrar:
1. Abra: ${o}
2. Digite a senha acima.
3. Crie a sua própria senha, com 4 números que só você saiba.

Esta senha vale até ${r(e)}. Depois de criar a sua, use sempre a sua.

Para ter o app na tela do celular:
Android: menu do navegador (3 pontinhos) e Adicionar à tela inicial.
iPhone: botão Compartilhar e Adicionar à Tela de Início.

Não passe sua senha para ninguém. Se precisar de ajuda, responda esta mensagem.`}const g=a=>!a||a==="sem_senha"||a==="provisoria_vencida";function l(a,n){const i=(e,o)=>`<section class="card"><div class="txt">
<p class="top">Capela Nossa Senhora Aparecida</p><h2>${s(e.name)}</h2>
<p class="row"><span>Número</span><b>${s(e.code)}</b></p><p class="row"><span>Senha</span><b class="pin">${s(e.pin)}</b></p>
<p class="how">1. Aponte a câmera para o código.<br>2. Digite esta senha.<br>3. Crie a sua, com 4 números.</p></div>
<div class="qr">${n[o]}<small>Vale até ${r(e.until)}</small></div></section>`;return`<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>Cartões de acesso</title><style>
*{box-sizing:border-box}body{font-family:Arial,sans-serif;color:#152038;margin:0 auto;padding:16px;max-width:210mm}
button{padding:12px 20px;font-size:15px;margin:0 0 8px}.tip{color:#5f6a82;font-size:13px;margin:0 0 16px}
main{display:grid;grid-template-columns:repeat(2,1fr)}
.card{display:flex;gap:4mm;justify-content:space-between;height:67mm;padding:6mm;border:1px dashed #9aa5bd;break-inside:avoid;overflow:hidden}
.txt{min-width:0}.top{margin:0;font-size:10px;color:#5f6a82}h2{margin:1mm 0 3mm;font-size:15px;line-height:1.2;max-height:2.4em;overflow:hidden}
.row{display:flex;align-items:baseline;gap:8px;margin:0 0 1.5mm}.row span{width:15mm;font-size:12px;color:#5f6a82}.row b{font-size:19px}.row .pin{letter-spacing:4px}
.how{margin:3mm 0 0;font-size:11px;line-height:1.5}.qr{flex:none;width:30mm;text-align:center}.qr svg{display:block;width:30mm;height:30mm}.qr small{display:block;margin-top:2mm;font-size:10px;color:#5f6a82}
@page{size:A4;margin:10mm}@media print{body{padding:0}button,.tip{display:none}}</style></head><body>
<button onclick="print()">Imprimir ou salvar em PDF</button><p class="tip">Entregue cada cartão só para a própria pessoa. Estas senhas não podem ser consultadas depois.</p>
<main>${a.map(i).join("")}</main></body></html>`}async function u(a,n){const i=window.open("","_blank");if(!i)return!1;const{default:e}=await m(async()=>{const{default:t}=await import("./browser-Duu7VnRf.js").then(p=>p.b);return{default:t}},__vite__mapDeps([0,1,2]),import.meta.url),o=await Promise.all(a.map(t=>e.toString(n(t.code),{type:"svg",margin:0})));return i.document.write(l(a,o)),i.document.close(),!0}export{h as a,g as n,u as p};
