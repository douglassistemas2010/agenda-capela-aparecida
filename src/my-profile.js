import { hideCpf } from "./cpf.js";

// Dados do próprio fiel, sempre com o CPF escondido (migração 041). Enquanto o banco não tiver
// a função nova, usa a antiga e esconde aqui mesmo. null = não conseguiu ler.
export async function loadMyProfile(db) {
  const view = await db.rpc("my_profile_view");
  if (!view.error) return view.data || null;
  const old = await db.rpc("my_profile");
  return old.error || !old.data ? null : { ...old.data, cpf: hideCpf(old.data.cpf) };
}
