// Atualização ao vivo (06/12/2026): quando alguém da equipe lança, fecha ou edita,
// as telas abertas (inclusive em outro celular/computador) recarregam sozinhas.
// Usa o Realtime do Supabase (migração 028, respeita o RLS) e, como reserva,
// recarrega ao voltar para a janela/app. Várias mudanças seguidas = 1 recarga.
export function subscribeLive(db, tables, onChange, wait = 700) {
  if (!db || !tables.length) return () => {};
  let timer = null;
  const fire = () => {
    clearTimeout(timer);
    timer = setTimeout(onChange, wait);
  };
  let channel = null;
  try {
    channel = db.channel("ao-vivo-" + tables.join("-") + "-" + Math.random().toString(36).slice(2, 8));
    tables.forEach((table) => channel.on("postgres_changes", { event: "*", schema: "public", table }, fire));
    channel.subscribe();
  } catch {
    channel = null;
  }
  const onVisible = () => document.visibilityState === "visible" && fire();
  document.addEventListener("visibilitychange", onVisible);
  window.addEventListener("focus", onVisible);
  return () => {
    clearTimeout(timer);
    document.removeEventListener("visibilitychange", onVisible);
    window.removeEventListener("focus", onVisible);
    if (channel) db.removeChannel(channel);
  };
}
