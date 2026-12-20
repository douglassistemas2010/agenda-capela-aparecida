import { dateKey, parseDay } from "./domain.js";

// Adesão ao app do dizimista (20/12/2026, migração 043).
// ativo      = abriu o app nos últimos 30 dias
// parado     = já usou, mas faz mais de 30 dias
// nao_entrou = recebeu senha e ainda não entrou
// sem_acesso = ainda não recebeu senha
export const ACTIVE_DAYS = 30;
export const ADOPTION = {
  ativo: { chip: "Ativos", label: "Ativo no app", short: "App ativo", hint: "abriu o app nos últimos 30 dias" },
  parado: { chip: "Parados", label: "Parado no app", short: "App parado", hint: "já usou o app, mas não abre há mais de 30 dias" },
  nao_entrou: { chip: "Não entraram", label: "Ainda não entrou", short: "Não entrou", hint: "tem senha, mas ainda não abriu o app" },
  sem_acesso: { chip: "Sem acesso", label: "Sem acesso ao app", short: "Sem acesso", hint: "ainda não recebeu a senha do app" },
};
export const ADOPTION_ORDER = ["ativo", "parado", "nao_entrou", "sem_acesso"];

export const daysSince = (stamp, today) =>
  Math.max(0, Math.round((parseDay(today) - parseDay(dateKey(new Date(stamp)))) / 86400000));

export function adoption(row, today) {
  if (row?.last_seen) return daysSince(row.last_seen, today) <= ACTIVE_DAYS ? "ativo" : "parado";
  if (row && (row.tem_conta || (row.senha && row.senha !== "sem_senha"))) return "nao_entrou";
  return "sem_acesso";
}

export function sinceText(stamp, today) {
  if (!stamp) return "nunca abriu";
  const d = daysSince(stamp, today);
  if (d === 0) return "hoje";
  if (d === 1) return "ontem";
  if (d < 31) return `há ${d} dias`;
  const m = Math.floor(d / 30);
  return m < 12 ? `há ${m} ${m === 1 ? "mês" : "meses"}` : "há mais de 1 ano";
}

export const PLATFORMS = { ios: "iPhone", android: "Android", computador: "Computador" };

// Aparelho de quem abre o app (só o tipo, nunca dado pessoal).
export function platformOf({ ua = "", touch = 0 } = {}) {
  if (/iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && touch > 1)) return "ios";
  if (/Android/.test(ua)) return "android";
  return "computador";
}

// Avisa o banco que o app foi aberto (no máximo a cada 30 minutos por aparelho).
let lastPing = 0;
export async function registerAppUse(db, env = {}) {
  const now = Date.now();
  if (!db?.rpc || now - lastPing < 30 * 60 * 1000) return;
  lastPing = now;
  try {
    await db.rpc("app_uso_registrar", {
      p_instalado: !!env.installed,
      p_plataforma: platformOf(env),
    });
  } catch { /* o registro de uso nunca atrapalha o app */ }
}
