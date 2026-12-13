// Página "Instalar o app" (13/12/2026): descobre o celular e o navegador para mostrar o passo a passo certo.
// Só decide texto e desenho; se errar, a pessoa ainda consegue pelos outros caminhos da página.
export function readDevice({ ua = "", touch = 0 } = {}) {
  const ipad = /iPad/.test(ua) || (/Macintosh/.test(ua) && touch > 1);
  if (ipad || /iPhone|iPod/.test(ua)) {
    const base = { os: "ios", ipad };
    if (/CriOS/.test(ua)) return { ...base, browser: "chrome" };
    const other = /FxiOS|EdgiOS|OPiOS|OPT\/|GSA\/|DuckDuckGo|FBAN|FBAV|Instagram|Line\/|WhatsApp/.test(ua);
    const version = Number((ua.match(/Version\/(\d+)/) || [])[1] || 0);
    if (other || !version || !/Safari\//.test(ua)) return { ...base, browser: "outro" };
    // A partir do iOS 26 o botão Compartilhar fica dentro dos três pontinhos.
    return { ...base, browser: "safari", dots: version >= 26 && !ipad };
  }
  if (/Android/.test(ua)) {
    const browser = /; wv\)|FBAN|FBAV|Instagram|Line\//.test(ua) ? "outro"
      : /SamsungBrowser/.test(ua) ? "samsung"
      : /Firefox/.test(ua) ? "firefox"
      : /EdgA|OPR\/|MiuiBrowser|HuaweiBrowser|DuckDuckGo|UCBrowser/.test(ua) ? "outro"
      : /Chrome\//.test(ua) ? "chrome" : "outro";
    return { os: "android", browser };
  }
  return { os: "computador", browser: "" };
}
// Número do carnê que veio no QR Code do cartão de acesso (só algarismos).
export const readCode = (search) => (new URLSearchParams(search).get("numero") || "").replace(/\D/g, "").slice(0, 12);
// Abre a mesma página no Chrome do Android (para quem escaneou por outro aplicativo).
export const chromeLink = (href) => {
  const u = new URL(href);
  return `intent://${u.host}${u.pathname}${u.search}#Intent;scheme=https;package=com.android.chrome;end`;
};
// Guardado no aparelho: no Android, o app instalado já abre pedindo só a senha desse número.
export const CARD_KEY = "capela_numero_cartao";
