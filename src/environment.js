// Dois ambientes, os dois com login, cada um com o SEU banco (decisão do Douglas, 20/12/2026).
// Qualidade: só dados fictícios, para testar à vontade. Produção: dados reais, link oficial.
const mode = import.meta.env?.MODE;
export const isQuality = mode === "qualidade";
// Exemplo fictício, sem banco: só para teste de tela no computador de quem programa. Nunca é publicado.
export const isSample = mode === "ficticio";
// O link das mensagens é sempre o do próprio ambiente: conta criada na Qualidade não existe na Produção.
export const officialPath = (path) => path.replace(/(qualidade\/)?(index\.html|painel\.html)?$/, "");
export const sitePath = (path, quality) => (quality ? path.replace(/(index|painel)\.html$/, "") : officialPath(path));
export const portalUrl = () => window.location.origin + sitePath(window.location.pathname, isQuality);
// Portal da equipe no computador (19/12/2026): "index.html?equipe" abre direto na entrada da equipe, com login
// separado do app do dizimista, para os dois ícones funcionarem ao mesmo tempo. Não concede nada: o cargo vem do banco.
// O "index.html" é de propósito: com o mesmo caminho do app, o Windows juntaria as duas janelas num ícone só.
// No iPhone o ícone próprio é a página "painel.html" (31/12/2026): nome e ícone diferentes do app do dizimista.
export const teamLink = (search, path) => new URLSearchParams(search || "").has("equipe") || /\/painel\.html$/.test(path || "");
export const isTeamPortal = teamLink(globalThis.location?.search, globalThis.location?.pathname);
// Onde o login fica guardado. "q2" = banco próprio da Qualidade: um login antigo, do banco real, não é reaproveitado. Na Produção do app é o padrão do Supabase: não mudar, senão todos saem da conta.
export const authKey = (quality, team) =>
  team ? (quality ? "capela-q2-equipe-auth" : "capela-equipe-auth") : quality ? "capela-q2-auth" : undefined;
// Endereço dos QR Codes impressos (cartaz e cartões de acesso). Papel não se atualiza: nunca mudar "?instalar".
export const installUrl = (code) => portalUrl() + "?instalar" + (code ? "&numero=" + encodeURIComponent(code) : "");
