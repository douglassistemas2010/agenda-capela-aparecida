// Usuários da equipe (07/12/2026): só o Administrador usa.
//   criar        {nome, sobrenome, perfil} -> cria nome.sobrenome com a senha padrão
//                                            (troca obrigatória no 1º acesso)
//   senha_padrao {user_id}                 -> volta à senha padrão e encerra as sessões
// A senha padrão fica no banco (capela_private), lida só aqui com a service_role.
import { createClient } from "npm:@supabase/supabase-js@2";
import { staffLogin, uniqueLogin, staffEmail } from "../_shared/staff-login.js";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-region",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (data: unknown, status = 200) => Response.json(data, { status, headers: cors });
const PERFIS: Record<string, string> = {
  agente_pastoral: "Pastoral do Dízimo",
  tesouraria: "Tesouraria de ofertas",
  admin: "Administrador",
};
const uuid = (v: unknown) => typeof v === "string" && /^[0-9a-f-]{36}$/i.test(v);
const clean = (v: unknown) => String(v ?? "").replace(/\s+/g, " ").trim().slice(0, 60);

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "Use POST" }, 405);
  try {
    const url = Deno.env.get("SUPABASE_URL")!;
    const caller = createClient(url, Deno.env.get("SUPABASE_ANON_KEY")!, {
      global: { headers: { Authorization: req.headers.get("Authorization") || "" } },
      auth: { persistSession: false, autoRefreshToken: false },
    });
    // has_role confere cargo, aprovação e se a sessão ainda existe (migração 030).
    const { data: { user: me } } = await caller.auth.getUser();
    const { data: isAdmin } = await caller.rpc("has_role", { roles: ["admin"] });
    if (!me || isAdmin !== true) return json({ status: "negado" }, 403);

    const admin = createClient(url, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { data: myProfile } = await admin.from("profiles").select("name").eq("id", me.id).maybeSingle();
    const audit = (row_id: string, action: string, summary: string) =>
      admin.from("audit_log").insert({ user_id: me.id, user_name: myProfile?.name || "Administrador", entity: "usuarios", row_id, action, summary });
    const defaultPassword = async () => {
      const { data } = await admin.rpc("staff_default_password_get");
      return typeof data === "string" && data.length >= 8 ? data : null;
    };

    const body = await req.json().catch(() => ({}));
    if (body?.action === "criar") {
      const perfil = String(body.perfil || "");
      if (!PERFIS[perfil]) return json({ status: "perfil_invalido" });
      const nome = clean(body.nome), sobrenome = clean(body.sobrenome);
      const base = staffLogin(nome, sobrenome);
      if (!base) return json({ status: "nome_invalido" });
      const senha = await defaultPassword();
      if (!senha) return json({ status: "sem_senha_padrao" });
      const { data: taken, error: takenError } = await admin.from("profiles").select("login").like("login", base + "%");
      if (takenError) throw takenError;
      const login = uniqueLogin(base, (taken || []).map((r: { login: string }) => r.login));
      const fullName = `${nome} ${sobrenome}`;
      const created = await admin.auth.admin.createUser({
        email: staffEmail(login),
        password: senha,
        email_confirm: true,
        user_metadata: { full_name: fullName, equipe: true },
      });
      if (created.error || !created.data.user) throw created.error || new Error("conta não criada");
      const id = created.data.user.id;
      const up = await admin.from("profiles")
        .update({ name: fullName, login, role: perfil, approved: true, must_change_password: true })
        .eq("id", id);
      if (up.error) {
        await admin.auth.admin.deleteUser(id);
        throw up.error;
      }
      await audit(id, "criou usuário", `${fullName} (${login}) · ${PERFIS[perfil]}`);
      return json({ status: "ok", login, id });
    }

    if (body?.action === "senha_padrao") {
      if (!uuid(body.user_id)) return json({ status: "negado" });
      if (body.user_id === me.id) return json({ status: "proprio" });
      const { data: alvo } = await admin.from("profiles").select("id,name,role,login").eq("id", body.user_id).maybeSingle();
      if (!alvo || alvo.role === "dizimista") return json({ status: "negado" });
      const senha = await defaultPassword();
      if (!senha) return json({ status: "sem_senha_padrao" });
      const r = await admin.auth.admin.updateUserById(alvo.id, { password: senha });
      if (r.error) throw r.error;
      const up = await admin.from("profiles").update({ must_change_password: true }).eq("id", alvo.id);
      if (up.error) throw up.error;
      await admin.rpc("staff_revoke_sessions", { p_user: alvo.id });
      await audit(alvo.id, "voltou à senha padrão", `${alvo.name || alvo.login} volta a entrar com a senha padrão`);
      return json({ status: "ok" });
    }
    return json({ error: "Ação desconhecida" }, 400);
  } catch (e) {
    console.error("equipe-usuarios", e);
    return json({ status: "erro" }, 500);
  }
});
