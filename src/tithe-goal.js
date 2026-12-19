// Regras do cartão "Dízimo da capela" (separadas da tela para poder testar).
// É o total da COMUNIDADE (soma de todos os dizimistas), nunca o valor do próprio fiel.
const cents = (n) => Math.round((Number(n) || 0) * 100);
// Centavos só aparecem quando existem: assim matriz + capela sempre fecha com o recebido.
const money = (n) => Number(n || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL", minimumFractionDigits: cents(n) % 100 ? 2 : 0, maximumFractionDigits: 2 });
const MONTHS = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
export const goalMonth = (competence) => MONTHS[Number(String(competence).slice(5)) - 1] || "";

export function goalView({ total = 0, goal = null, competence = "", percent = 60 } = {}, today = new Date()) {
  const t = Math.max(0, cents(total)) / 100;
  const g = Math.max(0, cents(goal)) / 100;
  const month = goalMonth(competence) || MONTHS[today.getMonth()];
  const pct = g > 0 ? Math.floor((cents(t) / cents(g)) * 100) : 0;
  const reached = g > 0 && t >= g;
  // As duas barras usam a mesma escala (a maior das duas = 100%), para comparar de olho.
  const top = Math.max(t, g) || 1;
  const goalWidth = g > 0 ? Math.round((g / top) * 100) : 0;
  const totalWidth = t > 0 && !g ? 100 : t > 0 ? Math.max(3, Math.round((t / top) * 100)) : 0;
  // Divisão com a matriz: mesma conta do fechamento do mês (summary em tithe-month.js).
  const parishPct = Number(percent ?? 60);
  const parish = Math.round((cents(t) * parishPct) / 100 + 1e-9) / 100;
  const chapel = (cents(t) - cents(parish)) / 100;
  // Gratidão, nunca cobrança (mesma regra do "Cuidar de perto").
  const note = reached
    ? "Obrigado, comunidade! Deus abençoe cada dizimista."
    : (g > 0 && t > 0 && pct > 0 ? `Já alcançamos ${pct}% da meta. ` : "") + "Soma de todos os dizimistas da capela.";
  return {
    total: t, goal: g, pct, reached, month, totalText: money(t), goalText: money(g), goalWidth, totalWidth, note,
    parishPct, chapelPct: 100 - parishPct, parishText: money(parish), chapelText: money(chapel),
  };
}
