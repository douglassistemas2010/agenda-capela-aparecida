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


// Motivos de ajuda pelo WhatsApp da capela (tela de entrada e Meu perfil).
export const HELP_REASONS = [
  "Esqueci minha senha",
  "Não consigo entrar no app",
  "Não sei o número do meu envelope",
  "Tenho uma dúvida",
];

// Mensagem pronta que chega no WhatsApp da capela, já com o motivo.
export function helpMessage({ reason, firstName, envelope }) {
  return [
    "Olá! Preciso de ajuda no app Fiel Dizimista.",
    `Motivo: ${reason}`,
    firstName ? `Nome: ${firstName}` : null,
    envelope ? `Envelope nº ${envelope}` : null,
  ].filter(Boolean).join("\n");
}
