// Dois ambientes (decisão do Douglas, 12/12/2026): Qualidade e Produção, os dois com login e com
// o MESMO banco. A Qualidade serve para ver as telas novas antes de irem para o link oficial.
const mode = import.meta.env?.MODE;
export const isQuality = mode === "qualidade";
// Exemplo fictício, sem banco: só para teste de tela no computador de quem programa. Nunca é publicado.
export const isSample = mode === "ficticio";
// Mensagens para as pessoas levam sempre o link oficial, mesmo quando saem da Qualidade.
export const officialPath = (path) => path.replace(/qualidade\/(index\.html)?$/, "");
export const portalUrl = () => window.location.origin + officialPath(window.location.pathname);
// Endereço dos QR Codes impressos (cartaz e cartões de acesso). Papel não se atualiza: nunca mudar "?instalar".
export const installUrl = (code) => portalUrl() + "?instalar" + (code ? "&numero=" + encodeURIComponent(code) : "");
