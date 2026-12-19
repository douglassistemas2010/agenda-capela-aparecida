// Regras do cartão "Dízimo da comunidade" (separadas da tela para poder testar).
const money = (n) => Number(n || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 0 });
const MONTHS = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];

export function goalView({ total = 0, goal = null, competence = "" } = {}, today = new Date()) {
  const t = Math.max(0, Number(total) || 0);
  const g = Math.max(0, Number(goal) || 0);
  const m = /^\d{4}-(\d{2})$/.test(competence) ? Number(competence.slice(5)) - 1 : today.getMonth();
  const pct = g > 0 ? Math.floor((t / g) * 100) : 0;
  const reached = g > 0 && t >= g;
  // Gratidão, nunca cobrança (mesma regra do "Cuidar de perto").
  const note = reached
    ? "Meta alcançada! Obrigado pela generosidade de cada um. Deus abençoe!"
    : g > 0
      ? "Juntos mantemos viva a nossa capela. Atualiza conforme a Pastoral lança."
      : "Obrigado a cada dizimista. Atualiza conforme a Pastoral lança.";
  return { total: t, goal: g, pct, reached, month: MONTHS[m], totalText: money(t), goalText: money(g), note };
}
