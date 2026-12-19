// Regras do cartão "Dízimo da capela" (separadas da tela para poder testar).
// É o total da COMUNIDADE (soma de todos os dizimistas), nunca o valor do próprio fiel.
const money = (n) => Number(n || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 0 });
const MONTHS = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];

export function goalView({ total = 0, goal = null, competence = "" } = {}, today = new Date()) {
  const t = Math.max(0, Number(total) || 0);
  const g = Math.max(0, Number(goal) || 0);
  const m = /^\d{4}-(\d{2})$/.test(competence) ? Number(competence.slice(5)) - 1 : today.getMonth();
  const pct = g > 0 ? Math.floor((t / g) * 100) : 0;
  const reached = g > 0 && t >= g;
  // As duas barras usam a mesma escala (a maior das duas = 100%), para comparar de olho.
  const top = Math.max(t, g) || 1;
  const goalWidth = g > 0 ? Math.round((g / top) * 100) : 0;
  const totalWidth = t > 0 ? Math.max(3, Math.round((t / top) * 100)) : 0;
  // Gratidão, nunca cobrança (mesma regra do "Cuidar de perto").
  const note = reached ? "Meta alcançada! Obrigado, comunidade. Deus abençoe!" : "Soma de todos os dizimistas da capela, atualizada pela Pastoral.";
  return { total: t, goal: g, pct, reached, month: MONTHS[m], totalText: money(t), goalText: money(g), goalWidth, totalWidth, note };
}
