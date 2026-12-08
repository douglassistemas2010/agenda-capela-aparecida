import { staffEmail } from "../supabase/functions/_shared/staff-login.js";

export const owner = {
  name: "Douglas Araujo Gomes",
  username: "douglas",
  email: "douglas_sistemas2010@hotmail.com",
};
// Login da equipe: "douglas" (dono), e-mail completo ou nome.sobrenome (vira o e-mail técnico).
// A autenticação e as permissões continuam no Supabase.
export function loginEmail(value) {
  const normalized = String(value || "")
    .trim()
    .toLowerCase();
  if (!normalized) return "";
  if (normalized === owner.username) return owner.email;
  if (normalized.includes("@")) return normalized;
  return staffEmail(normalized);
}
