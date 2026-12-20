// Dois ambientes (decisão do Douglas, 12/12/2026): Qualidade e Produção, os dois com login e com
// o MESMO banco. A Qualidade serve para ver as telas novas antes de irem para o link oficial.
const mode = import.meta.env?.MODE;
export const isQuality = mode === "qualidade";
// Exemplo fictício, sem banco: só para teste de tela no computador de quem programa. Nunca é publicado.
export const isSample = mode === "ficticio";
// Mensagens para as pessoas levam sempre o link oficial, mesmo quando saem da Qualidade.
export const officialPath = (path) => path.replace(/(qualidade\/)?(index\.html)?$/, "");
export const portalUrl = () => window.location.origin + officialPath(window.location.pathname);
// Portal da equipe no computador (19/12/2026): "index.html?equipe" abre direto na entrada da equipe, com login
// separado do app do dizimista, para os dois ícones funcionarem ao mesmo tempo. Não concede nada: o cargo vem do banco.
// O "index.html" é de propósito: com o mesmo caminho do app, o Windows juntaria as duas janelas num ícone só.
export const teamLink = (search) => new URLSearchParams(search || "").has("equipe");
export const isTeamPortal = teamLink(globalThis.location?.search);
// Onde o login fica guardado. Na Produção do app é o padrão do Supabase: não mudar, senão todos saem da conta.
export const authKey = (quality, team) =>
  team ? (quality ? "capela-qualidade-equipe-auth" : "capela-equipe-auth") : quality ? "capela-qualidade-auth" : undefined;
// Endereço dos QR Codes impressos (cartaz e cartões de acesso). Papel não se atualiza: nunca mudar "?instalar".
export const installUrl = (code) => portalUrl() + "?instalar" + (code ? "&numero=" + encodeURIComponent(code) : "");
