// Ajuste de português de comunicados (20/12/2026), no aparelho, sem custo e sem internet.
// Só regras SEGURAS (nunca mudam o sentido). Decisão do Douglas: sem IA, porque tem custo.
// Erro de digitação que não está nas listas abaixo continua com a correção do navegador (sublinhado vermelho).

// Palavras sem acento que, em português, só existem com acento (nenhuma tem outro sentido).
const ACENTOS = {
  // Pronomes, advérbios e conectivos
  voce: "você", voces: "vocês", nao: "não", sao: "são", estao: "estão", vao: "vão", tambem: "também",
  entao: "então", alem: "além", ja: "já", porem: "porém", ninguem: "ninguém", alguem: "alguém",
  ola: "olá", atras: "atrás", apos: "após", atraves: "através", sera: "será", tera: "terá",
  fara: "fará", podera: "poderá", devera: "deverá", havera: "haverá", estara: "estará", ficara: "ficará",
  serao: "serão", terao: "terão", farao: "farão", poderao: "poderão", irao: "irão", ficarao: "ficarão",
  ate: null, // "ate" é também o verbo comer: não corrigir
  // Tempo
  mes: "mês", tres: "três", ultimo: "último", ultima: "última", ultimos: "últimos", ultimas: "últimas",
  proximo: "próximo", proxima: "próxima", proximos: "próximos", proximas: "próximas",
  sabado: "sábado", terca: "terça", horario: "horário", horarios: "horários", aniversario: "aniversário",
  pascoa: "Páscoa", triduo: "tríduo",
  // Igreja e comunidade
  terco: "terço", tercos: "terços", ceu: "céu", pao: "pão", agua: "água", area: "área", musica: "música",
  familia: "família", familias: "famílias", paroquia: "paróquia", paroco: "pároco", ministerio: "ministério",
  catolica: "católica", catolico: "católico", gloria: "glória", vitoria: "vitória", historia: "história",
  misericordia: "misericórdia", conceicao: "conceição", graca: "graça", gracas: "graças",
  esperanca: "esperança", crianca: "criança", criancas: "crianças", uniao: "união", mae: "mãe", maes: "mães",
  irma: "irmã", irmas: "irmãs", irmao: "irmão", irmaos: "irmãos", voluntario: "voluntário", voluntarios: "voluntários",
  dizimo: "dízimo", dizimos: "dízimos", relatorio: "relatório", servico: "serviço", servicos: "serviços",
  endereco: "endereço", preco: "preço", cafe: "café",
  missao: "missão", reuniao: "reunião", comunhao: "comunhão", oracao: "oração", oracoes: "orações",
  celebracao: "celebração", celebracoes: "celebrações", informacao: "informação", informacoes: "informações",
  inscricao: "inscrição", inscricoes: "inscrições", doacao: "doação", doacoes: "doações",
  contribuicao: "contribuição", devolucao: "devolução", comunicacao: "comunicação", reflexao: "reflexão",
  atencao: "atenção", bencao: "bênção", bencaos: "bênçãos", coracao: "coração", salao: "salão",
  devocao: "devoção", intencao: "intenção", intencoes: "intenções", procissao: "procissão",
  confissao: "confissão", conducao: "condução", programacao: "programação", ordenacao: "ordenação",
  confraternizacao: "confraternização", organizacao: "organização", participacao: "participação",
  // Adjetivos comuns
  dificil: "difícil", facil: "fácil", possivel: "possível", responsavel: "responsável",
  disponivel: "disponível", obrigatorio: "obrigatório", necessario: "necessário",
};
const FRASES = [
  [/(?<![\p{L}])porisso(?![\p{L}])/giu, "por isso"],
  [/(?<![\p{L}])afim de(?![\p{L}])/giu, "a fim de"],
  [/(?<![\p{L}])derrepente(?![\p{L}])/giu, "de repente"],
  [/(?<![\p{L}])excess[aã]o(?![\p{L}])/giu, "exceção"],
  // Crase antes de horário: "as 19h", "ás 19:30", "as 19 horas".
  [/(?<![\p{L}])[aáAÁ]s (?=\d{1,2}(?:h|:\d\d| horas?)(?![\p{L}]))/gu, (m) => (m[0] === "A" || m[0] === "Á" ? "Às " : "às ")],
  // Nomes sagrados e próprios, sempre com maiúscula.
  [/(?<![\p{L}])(deus|jesus|cristo|maria|jose)(?![\p{L}])/giu, (m) => { const nome = { jose: "José" }[m.toLowerCase()] || m[0].toUpperCase() + m.slice(1).toLowerCase(); return m === m.toUpperCase() ? nome.toUpperCase() : nome; }],
  [/(?<![\p{L}])esp[ií]rito santo(?![\p{L}])/giu, "Espírito Santo"],
  [/(?<![\p{L}])sagrado cora[cç][aã]o(?![\p{L}])/giu, "Sagrado Coração"],
  [/(?<![\p{L}])imaculada concei[cç][aã]o(?![\p{L}])/giu, "Imaculada Conceição"],
  [/(?<![\p{L}])virgem maria(?![\p{L}])/giu, "Virgem Maria"],
];
const casar = (de, para) =>
  de === de.toUpperCase() && de.length > 1 ? para.toUpperCase()
    : de[0] === de[0].toUpperCase() ? para[0].toUpperCase() + para.slice(1)
      : para;
// Abreviações que terminam em ponto sem acabar a frase.
const ABREVIACOES = /(?<![\p{L}])(etc|sr|sra|srs|dr|dra|pe|pde|ex|obs|pág|tel|av|rua|nº|n|cel)\.$/iu;
const PALAVRA =/(?<![\p{L}\p{N}_@./:-])([\p{L}]+)(?![\p{L}\p{N}_@/-])/gu;

// Nomes próprios da comunidade, sempre com maiúscula.
const NOMES = [
  [/\bnossa senhora(?: aparecida)?\b/giu, (m) => m.toLowerCase().replace(/\b\p{L}/gu, (c) => c.toUpperCase())],
  [/\bsão (jose|jos[eé]|francisco|joão|joao|pedro|paulo|benedito|sebastião|sebastiao)\b/giu, (m) =>
    m.toLowerCase().replace(/\b\p{L}/gu, (c) => c.toUpperCase()).replace(/\bJose\b/, "José").replace(/\bJoao\b/, "João").replace(/\bSebastiao\b/, "Sebastião")],
];

export function fixPortuguese(text, { kind = "body" } = {}) {
  const original = String(text ?? "");
  let t = original.replace(/\r\n?/g, "\n").replace(/[ \t\u00a0]+/g, " ").replace(/ ?\n ?/g, "\n").replace(/\n{3,}/g, "\n\n").trim();
  if (kind === "title") t = t.replace(/\n+/g, " ");
  // Espaços e pontuação: "fim ,depois" -> "fim, depois". Horas (19:30), decimais (1,5) e endereços ficam como estão.
  t = t.replace(/ +([,.;:!?])/g, "$1");
  t = t.replace(/([,;!?])(?=[\p{L}])/gu, "$1 ");
  t = t.replace(/(\p{Ll})([.])(?=\p{Lu}\p{Ll})/gu, "$1$2 ");
  t = t.replace(/([!?]){2,}/g, "$1").replace(/\.{4,}/g, "...");
  // Acentos de palavras que não existem sem acento.
  t = t.replace(PALAVRA, (w) => {
    const certo = ACENTOS[w.toLowerCase()];
    return certo ? casar(w, certo) : w;
  });
  // "esta" só leva acento antes de particípio claro: "esta convidado", "está aberta".
  t = t.replace(/(?<![\p{L}])(esta)(?= (?:convidad|inscrit|aberto|aberta|marcad|previst|livre|presente|confirmad)\p{L}*)/giu, (w) => casar(w, "está"));
  for (const [re, to] of FRASES) t = t.replace(re, to);
  for (const [re, fn] of NOMES) t = t.replace(re, fn);
  // Maiúscula no começo do texto e depois de ponto final, ! ou ?.
  t = t.replace(/^(\P{L}*)(\p{Ll})/u, (_, a, b) => a + b.toUpperCase());
  t = t.replace(/([.!?]["')”]?\s+)(\p{Ll})/gu, (m, a, b, pos) => {
    const antes = t.slice(0, pos + 1);
    if (/\.\.\.?$/.test(antes) || ABREVIACOES.test(antes)) return m; // "etc. e tal", "Sra. maria" ficam
    return a + b.toUpperCase();
  });
  t = t.replace(/(\n)(\p{Ll})/gu, (_, a, b) => a + b.toUpperCase());
  // Mensagem termina com ponto; título não.
  if (kind === "body" && /[\p{L}\p{N}]$/u.test(t)) t += ".";
  if (kind === "title") t = t.replace(/[.,;:]+$/, "");
  return { text: t, changed: t !== original.trim() && t !== original };
}
