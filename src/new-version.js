// 18/12/2026: quando uma versão nova é publicada com o app ainda aberto no celular, as telas
// carregadas sob demanda (Meu dízimo, Dízimos, Caixa...) procuram arquivos da versão anterior,
// que já não existem: o botão "não abria" e a tela ficava vazia. Agora o app recarrega sozinho
// UMA vez e abre a versão nova. Trava de 30 s para nunca ficar recarregando sem parar.
const KEY = "capela-recarregou-versao";
export const isStaleChunkError = (reason) =>
  /dynamically imported module|Importing a module script failed|error loading dynamically imported module|Failed to fetch dynamically/i.test(
    String(reason?.message || reason || ""),
  );

export function reloadForNewVersion(now = Date.now(), store = globalThis.sessionStorage, reload = () => globalThis.location.reload()) {
  let last = 0;
  try { last = Number(store?.getItem(KEY) || 0); } catch {}
  if (now - last < 30000) return false;
  try { store?.setItem(KEY, String(now)); } catch {}
  reload();
  return true;
}

export function watchNewVersion(win = globalThis.window) {
  if (!win?.addEventListener) return;
  // Evento do Vite quando um pacote sob demanda não carrega.
  win.addEventListener("vite:preloadError", (e) => { if (reloadForNewVersion()) e.preventDefault(); });
  // Reserva para navegadores em que o erro chega como promessa rejeitada (ex.: Safari).
  win.addEventListener("unhandledrejection", (e) => { if (isStaleChunkError(e.reason)) reloadForNewVersion(); });
}
