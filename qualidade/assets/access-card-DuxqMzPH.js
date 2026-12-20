const __vite__mapDeps=(i,m=__vite__mapDeps,d=(m.f||(m.f=["./browser-CMjqW9rH.js","./environment-BqghobVy.js"])))=>i.map(i=>d[i]);
import{_ as d}from"./environment-BqghobVy.js";const r=a=>String(a??"").replace(/[&<>"']/g,n=>`&#${n.charCodeAt(0)};`),p=a=>new Date(a).toLocaleDateString("pt-BR",{timeZone:"America/Sao_Paulo"}),l=a=>String(a||"").trim().split(/\s+/)[0]||"";function u({name:a,code:n,pin:e,until:o},t){return`Olá, ${l(a)}! Aqui é da Pastoral do Dízimo da Capela Nossa Senhora Aparecida.

Sua senha do Portal do Dizimista:
Número: ${n}
Senha: ${e}

Como entrar:
1. Abra: ${t}
2. Digite a senha acima.
3. Crie a sua própria senha, com 4 números que só você saiba.

Esta senha vale até ${p(o)}. Depois de criar a sua, use sempre a sua.

Para ter o app na tela do celular:
Android: menu do navegador (3 pontinhos) e Adicionar à tela inicial.
iPhone: botão Compartilhar e Adicionar à Tela de Início.

Não passe sua senha para ninguém. Se precisar de ajuda, responda esta mensagem.`}const s=a=>Date.parse(new Date(a).toLocaleDateString("en-CA",{timeZone:"America/Sao_Paulo"})+"T12:00:00Z")/864e5;function g(a,n=new Date){const e=Math.round(s(a)-s(n));return e>1?`vence em ${e} dias`:e===1?"vence amanhã":e===0?"vence hoje":"venceu"}const f=a=>!a||a==="sem_senha"||a==="provisoria_vencida";function c(a,n){const e=(o,t)=>`<section class="card"><div class="txt">
<p class="top">Capela Nossa Senhora Aparecida</p><h2>${r(o.name)}</h2>
<p class="row"><span>Número</span><b>${r(o.code)}</b></p><p class="row"><span>Senha</span><b class="pin">${r(o.pin)}</b></p>
<p class="how">1. Aponte a câmera para o código e instale o app.<br>2. Abra o app e entre com o número e a senha.<br>3. Crie a sua senha, com 4 números.</p></div>
<div class="qr">${n[t]}<small>Vale até ${p(o.until)}</small></div></section>`;return`<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>Cartões de acesso</title><style>
*{box-sizing:border-box}body{font-family:Arial,sans-serif;color:#152038;margin:0 auto;padding:16px;max-width:210mm}
button{padding:12px 20px;font-size:15px;margin:0 0 8px}.tip{color:#5f6a82;font-size:13px;margin:0 0 16px}
main{display:grid;grid-template-columns:repeat(2,1fr)}
.card{display:flex;gap:4mm;justify-content:space-between;height:67mm;padding:6mm;border:1px dashed #9aa5bd;break-inside:avoid;overflow:hidden}
.txt{min-width:0}.top{margin:0;font-size:10px;color:#5f6a82}h2{margin:1mm 0 3mm;font-size:15px;line-height:1.2;max-height:2.4em;overflow:hidden}
.row{display:flex;align-items:baseline;gap:8px;margin:0 0 1.5mm}.row span{width:15mm;font-size:12px;color:#5f6a82}.row b{font-size:19px}.row .pin{letter-spacing:4px}
.how{margin:3mm 0 0;font-size:11px;line-height:1.5}.qr{flex:none;width:30mm;text-align:center}.qr svg{display:block;width:30mm;height:30mm}.qr small{display:block;margin-top:2mm;font-size:10px;color:#5f6a82}
@page{size:A4;margin:10mm}@media print{body{padding:0}button,.tip{display:none}}</style></head><body>
<button onclick="print()">Imprimir ou salvar em PDF</button><p class="tip">Entregue cada cartão só para a própria pessoa. Cada senha vale uma entrada.</p>
<main>${a.map(e).join("")}</main></body></html>`}async function b(a,n){const e=window.open("","_blank");if(!e)return!1;const{default:o}=await d(async()=>{const{default:i}=await import("./browser-CMjqW9rH.js").then(m=>m.b);return{default:i}},__vite__mapDeps([0,1]),import.meta.url),t=await Promise.all(a.map(i=>o.toString(n(i.code),{type:"svg",margin:0})));return e.document.write(c(a,t)),e.document.close(),!0}export{u as a,g as e,f as n,b as p};
