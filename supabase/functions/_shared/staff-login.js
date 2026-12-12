// Usuário da equipe = nome.sobrenome (sem acento, minúsculo). Um arquivo só, usado
// pelo app (prévia do login), pela Edge Function equipe-usuarios e pelos testes.
// O login vira o e-mail técnico <login>@equipe.invalid (domínio reservado: nunca recebe e-mail).
export const STAFF_DOMAIN = "equipe.invalid";
const PARTICLES = new Set(["da", "de", "do", "das", "dos", "e"]);

const words = (text) =>
  String(text || "")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z\s]/g, " ")
    .split(/\s+/)
    .filter((w) => w && !PARTICLES.has(w));

// "Maria Aparecida", "da Silva" -> "maria.silva". Sem nome ou sobrenome -> null.
export function staffLogin(nome, sobrenome) {
  const a = words(nome), b = words(sobrenome);
  if (!a.length || !b.length) return null;
  return `${a[0]}.${b[b.length - 1]}`;
}

// Se o login já existe, acrescenta 2, 3... (maria.silva2).
export function uniqueLogin(base, taken) {
  const used = new Set([...(taken || [])].map((l) => String(l).toLowerCase()));
  let login = base, k = 1;
  while (used.has(login)) login = base + ++k;
  return login;
}

export const staffEmail = (login) => `${login}@${STAFF_DOMAIN}`;
export const isStaffEmail = (email) => String(email || "").toLowerCase().endsWith("@" + STAFF_DOMAIN);

// Senha provisória sorteada, só daquela pessoa: 4 letras + 4 números, sem caracteres
// que confundem (i, l, o). Ex.: "kmtr-4827". Troca obrigatória no 1º acesso.
const LETTERS = "abcdefghjkmnpqrstuvwxyz";
const pick = (n) => {
  const max = 256 - (256 % n), b = new Uint8Array(1);
  do crypto.getRandomValues(b); while (b[0] >= max);
  return b[0] % n;
};
export const staffPassword = () =>
  Array.from({ length: 4 }, () => LETTERS[pick(LETTERS.length)]).join("") + "-" +
  Array.from({ length: 4 }, () => pick(10)).join("");
