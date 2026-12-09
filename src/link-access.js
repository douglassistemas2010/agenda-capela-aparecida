// Links de teste da página "Meus projetos" (pedido do Douglas, 08/12/2026, fase de testes):
//   equipe:    ?usuario=nome.sobrenome#senha=...  → Área da equipe com usuário e senha preenchidos
//   dizimista: ?numero=9999#senha=1234            → entra direto com o número e a senha de 4 números
// A senha fica no "#" (o navegador não envia ao servidor) e sai do endereço na hora.
// Este módulo é importado pelo main.jsx, então roda antes de tudo (o FielEntrada é carregado depois).
const read = () => {
  try {
    const url = new URL(window.location.href);
    const hash = new URLSearchParams(url.hash.slice(1));
    const pass = hash.get("senha") || "";
    if (hash.has("senha")) {
      hash.delete("senha");
      url.hash = hash.toString();
    }
    const hasUser = url.searchParams.has("usuario");
    const u = String(url.searchParams.get("usuario") || "").trim().toLowerCase();
    url.searchParams.delete("usuario"); // ?numero continua: o FielEntrada lê e limpa
    if (hasUser || pass) window.history.replaceState(null, "", url.pathname + url.search + url.hash);
    const user = hasUser && /^[a-z0-9._-]{2,60}$/.test(u) ? u : null;
    return {
      user,
      pass: user && pass.length <= 128 ? pass : "",
      pin: !user && url.searchParams.has("numero") && /^\d{4}$/.test(pass) ? pass : "",
    };
  } catch {
    return { user: null, pass: "", pin: "" };
  }
};
const access = read();
export const linkUser = access.user;
export const linkPass = access.pass;
export const linkPin = access.pin;
