// Avisos no padrão SaaS (aprovado pelo Douglas em 08/12/2026): cartão branco pequeno no topo,
// ícone na cor do resultado e saída sozinha. O tom vem do próprio texto; quando quem chama já sabe
// que falhou, diz: notify(texto, "erro"). Erro vindo do banco ou da rede é sempre "erro" (19/12/2026).
const REDE = /failed to fetch|fetch failed|networkerror|network request failed|load failed|err_internet|err_network|timed? ?out|aborted/i;
const TECNICO = [
  [REDE, "Sem internet no momento. Confira a conexão e tente de novo."],
  [/permission denied|row-level security|not authorized|unauthorized|insufficient privilege/i, "Seu acesso não permite esta ação."],
  [/\bjwt\b|refresh token|session (expired|not found|missing)/i, "Seu acesso venceu. Saia e entre de novo."],
  [/duplicate key|unique constraint/i, "Este registro já existe."],
  [/\bviolates\b|invalid input|out of range|value too long|null value/i, "Confira os dados preenchidos e tente de novo."],
  [/schema cache|does not exist|json object requested|^\w*Error\b|internal server|bad gateway|service unavailable|could not |cannot |unexpected/i, "Não foi possível concluir agora. Tente de novo."],
];
export const erroDeRede = (e) => !!e && (REDE.test(String(e.message || e)) || e.name === "AuthRetryableFetchError");
// Nunca mostrar erro técnico (em inglês) para as pessoas: vira frase simples.
export function avisoTexto(m) {
  const t = String(m?.message || m || "").trim();
  const achado = TECNICO.find(([re]) => re.test(t));
  if (!achado) return t;
  const inicio = t.match(/^(Não foi possível[^:.]*)[:.]/);
  return inicio ? `${inicio[1]}. ${achado[1]}` : achado[1];
}
const ERRO = /^(não foi possível|não conseguimos|erro)|inválid|não pode|não confer|exige|exclusiva|só pode|não foi alterado|^conecte-se|^permita|pausado|é necessário|já existe|já está (fechad|vinculad|ligad)|não está fechado|acabou de ser|mudaram enquanto|sem permissão|sem internet no|acesso (negado|não permite|venceu)|^somente (a|o) |^só o |inexistente|não encontrad|pequeno demais|deve ser posterior/i;
const ATENCAO = /^(digite|informe|escolha|escreva|use pelo|confira|cadastre|celular com ddd|atualize|marque|nenhuma data|peça|seu perfil permite)/i;
const INFO = /^(demonstração|modo análise|prévia|central de|aviso na fila|confira seu e-mail)/i;

export function avisoTom(m, tom) {
  if (tom) return tom;
  const t = String(m || "").trim();
  if (ERRO.test(t)) return "erro";
  if (INFO.test(t)) return "info";
  if (ATENCAO.test(t)) return "atencao";
  return "ok";
}

// Sucesso curto some rápido; erro e textos longos ficam mais tempo para dar tempo de ler.
export function avisoTempo(m, dado) {
  const tom = avisoTom(m, dado);
  const base = tom === "ok" ? 3500 : tom === "erro" ? 6000 : 5000;
  return Math.min(9000, base + Math.max(0, String(m || "").length - 60) * 40);
}

// Saudação pela hora do aparelho.
export function saudacao(hora) {
  return hora >= 5 && hora < 12 ? "Bom dia" : hora >= 12 && hora < 18 ? "Boa tarde" : "Boa noite";
}
