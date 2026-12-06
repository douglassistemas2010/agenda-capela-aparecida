// Regras da entrada do fiel (envelope + nascimento + PIN), sem React: testáveis.
export const digits = (v, n) => String(v || "").replace(/\D/g, "").slice(0, n);

export function maskPhone(v) {
  const d = digits(v, 11);
  if (d.length <= 2) return d;
  if (d.length <= 6) return `(${d.slice(0, 2)}) ${d.slice(2)}`;
  if (d.length <= 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
  return `(${d.slice(0, 2)}) ${d.slice(2, 3)} ${d.slice(3, 7)}-${d.slice(7)}`;
}

// {d, m, y} digitados -> "AAAA-MM-DD" ou null (data inexistente, futura ou antes de 1900).
export function isoDate({ d, m, y }, today = new Date()) {
  const dd = Number(d), mm = Number(m), yy = Number(y);
  if (!dd || !mm || String(y).length !== 4) return null;
  const dt = new Date(Date.UTC(yy, mm - 1, dd));
  if (dt.getUTCDate() !== dd || dt.getUTCMonth() !== mm - 1 || yy < 1900 || dt > today) return null;
  return `${yy}-${String(mm).padStart(2, "0")}-${String(dd).padStart(2, "0")}`;
}


// Endereço em partes (Meu perfil): "Rua X, 123 - Bairro" <-> { rua, numero, bairro }.
// No banco continua um texto só (parishioners.address), como vem do relatório da matriz.
export function splitAddress(text) {
  let rest = String(text || "").trim();
  let bairro = "";
  const dash = rest.lastIndexOf(" - ");
  if (dash > 0) { bairro = rest.slice(dash + 3).trim(); rest = rest.slice(0, dash).trim(); }
  const m = rest.match(/^(.*?)(?:,\s*|\s+)(?:n[º°o.]?\s*)?(\d+[A-Za-z]?|s\/n)$/i);
  if (m && m[1].trim()) return { rua: m[1].trim().replace(/,$/, ""), numero: m[2], bairro };
  return { rua: rest, numero: "", bairro };
}

export function joinAddress({ rua, numero, bairro }) {
  const r = String(rua || "").trim(), n = String(numero || "").trim(), b = String(bairro || "").trim();
  return [r && n ? `${r}, ${n}` : r || n, b].filter(Boolean).join(" - ");
}

// Motivos de ajuda pelo WhatsApp da capela (tela de entrada e Meu perfil).
// 06/12/2026: atendimento pela Pastoral do Dízimo; inclui quem é novo e quer se cadastrar.
export const HELP_REASONS = [
  "Não sei meu número de dizimista",
  "Sou novo e quero me cadastrar no app",
  "Esqueci minha senha",
  "Não consigo entrar no app",
  "Tenho uma dúvida",
];

// Mensagem pronta que chega no WhatsApp da capela, já com o motivo.
export function helpMessage({ reason, firstName, envelope }) {
  return [
    "Olá, Pastoral do Dízimo! Preciso de ajuda no Portal do Dizimista.",
    `Motivo: ${reason}`,
    firstName ? `Nome: ${firstName}` : null,
    envelope ? `Dizimista nº ${envelope}` : null,
    "Pode me orientar, por favor? 🙏",
  ].filter(Boolean).join("\n");
}
