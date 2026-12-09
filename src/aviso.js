// Avisos no padrão SaaS (aprovado pelo Douglas em 08/12/2026): cartão branco pequeno no topo,
// ícone na cor do resultado e saída sozinha. O tom vem do próprio texto, então as ~140
// chamadas de notify("...") continuam iguais.
const ERRO = /^(não foi possível|não conseguimos|erro)|inválid|não pode|não confer|exige|exclusiva|só pode|não foi alterado|^conecte-se|^permita|pausado|é necessário/i;
const ATENCAO = /^(digite|informe|escolha|escreva|use pelo|confira|cadastre|celular com ddd|atualize|nenhuma data|o horário|peça|seu perfil permite)/i;
const INFO = /^(demonstração|modo análise|prévia|central de|aviso na fila|confira seu e-mail)/i;

export function avisoTom(m) {
  const t = String(m || "").trim();
  if (ERRO.test(t)) return "erro";
  if (INFO.test(t)) return "info";
  if (ATENCAO.test(t)) return "atencao";
  return "ok";
}

// Sucesso curto some rápido; erro e textos longos ficam mais tempo para dar tempo de ler.
export function avisoTempo(m) {
  const tom = avisoTom(m);
  const base = tom === "ok" ? 3500 : tom === "erro" ? 6000 : 5000;
  return Math.min(9000, base + Math.max(0, String(m || "").length - 60) * 40);
}

// Saudação pela hora do aparelho.
export function saudacao(hora) {
  return hora >= 5 && hora < 12 ? "Bom dia" : hora >= 12 && hora < 18 ? "Boa tarde" : "Boa noite";
}
