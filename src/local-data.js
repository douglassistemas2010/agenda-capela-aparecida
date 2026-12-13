// Teste com dados reais neste computador (npm run testar:reais): guarda a cópia lida do servidor local.
// Na produção e na qualidade "isLocalReal" é falso e nada disto existe no pacote.
export const isLocalReal = import.meta.env?.MODE === "dados-reais";
let copy = null;
export const realCopy = () => copy;
export async function loadRealCopy() {
  const r = await fetch("/__dados-reais.json");
  if (!r.ok) throw Error("Não foi possível ler a cópia dos dados.");
  copy = await r.json();
}
