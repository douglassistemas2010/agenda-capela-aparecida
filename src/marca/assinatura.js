// Assinatura Douglas.dev: o nome se decifra ao aparecer e ao passar o mouse. Gerado por douglas.dev/kit/gerar-kit.cjs: não editar aqui.
// Serve para página comum e para app que redesenha a tela: encontra sozinha toda .dd-assinatura.
(() => {
  if (typeof document === 'undefined' || window.__ddAssinatura) return;
  window.__ddAssinatura = true;
  const parado = matchMedia('(prefers-reduced-motion: reduce)'), sinais = '<>/{}[]=+01', certo = ['douglas', '.dev'];
  let ultima = -1e9;
  const decifra = a => {
    const nome = a.querySelector('.dd-nome');
    if (!nome || a.ddRoda || parado.matches) return;
    const partes = [...nome.children].map(p => p.firstChild), t0 = performance.now();
    a.ddRoda = true; ultima = t0; nome.style.width = nome.offsetWidth + 'px';
    const passo = agora => {
      const feito = (agora - t0) / 75 - 3; let k = 0;
      partes.forEach((p, i) => { p.nodeValue = [...certo[i]].map(c => k++ <= feito ? c : sinais[Math.random() * sinais.length | 0]).join(''); });
      if (feito < 11 && a.isConnected) return requestAnimationFrame(passo);
      partes.forEach((p, i) => { p.nodeValue = certo[i]; }); nome.style.width = ''; a.ddRoda = false;
    };
    requestAnimationFrame(passo);
  };
  const olho = new IntersectionObserver(es => es.forEach(({target: a, isIntersecting: v}) => {
    if (v && !a.classList.contains('dd-liga') && performance.now() - ultima > 4000) decifra(a);
    a.classList.toggle('dd-liga', v);
  }), {threshold: .6});
  const acha = () => document.querySelectorAll('.dd-assinatura').forEach(a => { if (a.ddPronta) return; a.ddPronta = true; olho.observe(a); a.addEventListener('pointerenter', () => decifra(a)); });
  let marcado = false;
  const agenda = () => { if (marcado) return; marcado = true; requestAnimationFrame(() => { marcado = false; acha(); }); };
  const liga = () => { acha(); new MutationObserver(agenda).observe(document.body, {childList: true, subtree: true}); };
  document.body ? liga() : addEventListener('DOMContentLoaded', liga);
})();
