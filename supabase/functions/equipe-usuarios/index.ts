// Usuários da equipe (07/12/2026): só o Administrador usa.
//   criar      {nome, sobrenome, perfis} -> cria nome.sobrenome e devolve a senha provisória
//   nova_senha {user_id}                 -> sorteia outra provisória e encerra as sessões
// A senha provisória é só daquela pessoa, aparece uma vez e a troca é obrigatória (migração 035).
import { createClient } from "npm:@supabase/supabase-js@2";
import { staffLogin, uniqueLogin, staffEmail, staffPassword } from "../_shared/staff-login.js";
import { staffRoles, staffRolesLabel } from "../_shared/staff-roles.js";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-region",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (data: unknown, status = 200) => Response.json(data, { status, headers: cors });
const uuid = (v: unknown) => typeof v === "string" && /^[0-9a-f-]{36}$/i.test(v);
const clean = (v: unknown) => String(v ?? "").replace(/\s+/g, " ").trim().slice(0, 60);

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "Use POST" }, 405);
  let etapa = "permissao";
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

    const body = await req.json().catch(() => ({}));
    if (body?.action === "criar") {
      // "perfil" (um só) é o formato do site anterior; continua aceito.
      const perfis = staffRoles(body.perfis ?? body.perfil);
      if (!perfis) return json({ status: "perfil_invalido" });
      const nome = clean(body.nome), sobrenome = clean(body.sobrenome);
      const base = staffLogin(nome, sobrenome);
      if (!base) return json({ status: "nome_invalido" });
      const senha = staffPassword();
      etapa = "verificar_login";
      const { data: taken, error: takenError } = await admin.from("profiles").select("login").like("login", base + "%");
      if (takenError) throw takenError;
      const login = uniqueLogin(base, (taken || []).map((r: { login: string }) => r.login));
      const fullName = `${nome} ${sobrenome}`;
      etapa = "criar_conta";
      const created = await admin.auth.admin.createUser({
        email: staffEmail(login),
        password: senha,
        email_confirm: true,
        user_metadata: { full_name: fullName, equipe: true },
      });
      if (created.error || !created.data.user) throw created.error || new Error("conta não criada");
      const id = created.data.user.id;
      etapa = "gravar_perfil";
      const up = await admin.from("profiles")
        .update({ name: fullName, login, role: perfis[0], extra_roles: perfis.slice(1), approved: true, must_change_password: true })
        .eq("id", id);
      const mark = up.error ? up : await admin.rpc("staff_temp_mark", { p_user: id });
      if (mark.error) {
        await admin.auth.admin.deleteUser(id);
        throw mark.error;
      }
      await audit(id, "criou usuário", `${fullName} (${login}) · ${staffRolesLabel(perfis)}`);
      return json({ status: "ok", login, id, senha });
    }

    if (body?.action === "nova_senha") {
      if (!uuid(body.user_id)) return json({ status: "negado" });
      if (body.user_id === me.id) return json({ status: "proprio" });
      const { data: alvo } = await admin.from("profiles").select("id,name,role,login").eq("id", body.user_id).maybeSingle();
      if (!alvo || alvo.role === "dizimista") return json({ status: "negado" });
      const senha = staffPassword();
      etapa = "trocar_senha";
      const r = await admin.auth.admin.updateUserById(alvo.id, { password: senha });
      if (r.error) throw r.error;
      // Exige a troca e encerra as sessões abertas.
      const mark = await admin.rpc("staff_temp_mark", { p_user: alvo.id });
      if (mark.error) throw mark.error;
      await audit(alvo.id, "gerou senha provisória", `Nova senha provisória para ${alvo.name || alvo.login}; sessões anteriores encerradas`);
      return json({ status: "ok", login: alvo.login, senha });
    }
    return json({ error: "Ação desconhecida" }, 400);
  } catch (e) {
    console.error("equipe-usuarios", e);
    // Motivo legível para a tela (sem detalhes internos); o detalhe fica no log.
    const msg = String((e as { message?: string })?.message || "");
    const motivo = /already (been )?registered|already exists/i.test(msg) ? "login_existe"
      : /permission denied/i.test(msg) ? "permissao_banco" : etapa;
    return json({ status: "erro", motivo }, 500);
  }
});
