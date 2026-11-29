// Push no aparelho. O fiel recebe sempre os avisos da equipe (sem escolher
// assuntos); o sistema do celular exige só que ele autorize uma vez.

// "on" | "off" | "denied" | "unsupported"
export async function pushState() {
  try {
    if (!("serviceWorker" in navigator) || !("PushManager" in window))
      return "unsupported";
    if (Notification.permission === "denied") return "denied";
    const sw = await navigator.serviceWorker.getRegistration();
    const sub = sw && (await sw.pushManager.getSubscription());
    return sub && Notification.permission === "granted" ? "on" : "off";
  } catch {
    return "unsupported";
  }
}

export async function enablePush(db, session) {
  if (!("serviceWorker" in navigator) || !("PushManager" in window))
    return {
      ok: false,
      message:
        "No iPhone: toque em Compartilhar > Adicionar à Tela de Início e abra o app por lá.",
    };
  const key = import.meta.env.VITE_VAPID_PUBLIC_KEY;
  if (!key)
    return { ok: false, message: "As notificações ainda aguardam a configuração do serviço." };
  try {
    const permission = await Notification.requestPermission();
    if (permission !== "granted")
      return {
        ok: false,
        message: "Toque em Permitir quando o celular perguntar sobre notificações.",
      };
    const sw = await navigator.serviceWorker.ready;
    const padding = "=".repeat((4 - (key.length % 4)) % 4);
    const raw = atob((key + padding).replace(/-/g, "+").replace(/_/g, "/"));
    const sub =
      (await sw.pushManager.getSubscription()) ||
      (await sw.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: Uint8Array.from(raw, (c) => c.charCodeAt(0)),
      }));
    const { error } = await db.from("push_subscriptions").upsert(
      { user_id: session.user.id, endpoint: sub.endpoint, subscription: sub.toJSON() },
      { onConflict: "endpoint" },
    );
    if (error) throw error;
    return { ok: true, message: "Pronto! Você vai receber os avisos da capela." };
  } catch (err) {
    return { ok: false, message: err.message };
  }
}
