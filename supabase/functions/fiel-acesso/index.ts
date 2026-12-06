// Entrada do fiel sem e-mail e sem senha (migração 023).
//   verificar  {envelope, nascimento}        -> confere o cadastro
//   criar_pin  {envelope, nascimento, pin}   -> grava o PIN e entra
//   entrar     {envelope, pin}               -> entra com o PIN
// A sessão é aberta com um link mágico gerado aqui (nenhum e-mail é enviado):
// o app troca o token_hash por sessão com auth.verifyOtp.
import { createClient } from "npm:@supabase/supabase-js@2";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-region",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (data: unknown, status = 200) =>
  Response.json(data, { status, headers: cors });
const envelopeOk = (v: unknown) =>
  typeof v === "string" && /^[0-9A-Za-z-]{1,12}$/.test(v.trim());
const dateOk = (v: unknown) =>
  typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v);
const pinOk = (v: unknown) => typeof v === "string" && /^\d{4}$/.test(v);
const firstName = (n: string) => String(n || "").trim().split(/\s+/)[0] || "";
// Conta técnica do fiel: e-mail que nunca recebe mensagens.
const techEmail = (id: string) => `fiel-${id}@dizimista.invalid`;

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "Método não permitido" }, 405);
  try {
    const admin = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
      { auth: { persistSession: false, autoRefreshToken: false } },
    );
    const body = await req.json().catch(() => ({}));
    const action = body?.action;
    const envelope = String(body?.envelope ?? "").trim();
    if (!envelopeOk(envelope)) return json({ status: "nao_confere" });

    // Abre a sessão da conta ligada ao cadastro (cria a conta na 1ª vez).
    async function session(r: Record<string, string>) {
      let userId = r.user_id;
      if (!userId) {
        const created = await admin.auth.admin.createUser({
          email: techEmail(r.id),
          email_confirm: true,
          user_metadata: { full_name: r.name, fiel: true },
        });
        if (created.error) {
          // Conta já existe (tentativa anterior interrompida): reaproveita.
          const { data } = await admin.auth.admin.listUsers({ page: 1, perPage: 1000 });
          const found = data?.users?.find((u) => u.email === techEmail(r.id));
          if (!found) throw created.error;
          userId = found.id;
        } else userId = created.data.user!.id;
        const link = await admin.rpc("fiel_link_user", {
          p_parishioner: r.id,
          p_user: userId,
        });
        if (link.error) throw link.error;
      }
      const { data: u } = await admin.auth.admin.getUserById(userId);
      const email = u?.user?.email;
      if (!email) throw new Error("conta sem e-mail");
      const gen = await admin.auth.admin.generateLink({ type: "magiclink", email });
      if (gen.error) throw gen.error;
      return {
        status: "ok",
        first_name: firstName(r.name),
        number: r.code,
        token_hash: gen.data.properties.hashed_token,
      };
    }

    if (action === "verificar") {
      if (!dateOk(body?.nascimento)) return json({ status: "nao_confere" });
      const { data, error } = await admin.rpc("fiel_check", {
        p_code: envelope,
        p_birthday: body.nascimento,
      });
      if (error) throw error;
      return json({
        status: data.status,
        first_name: data.name ? firstName(data.name) : undefined,
        number: data.code,
      });
    }
    if (action === "criar_pin") {
      if (!dateOk(body?.nascimento) || !pinOk(body?.pin))
        return json({ status: "nao_confere" });
      const { data, error } = await admin.rpc("fiel_set_pin", {
        p_code: envelope,
        p_birthday: body.nascimento,
        p_pin: body.pin,
      });
      if (error) throw error;
      if (data.status !== "ok") return json({ status: data.status });
      return json(await session(data));
    }
    if (action === "redefinir") {
      // Esqueci a senha: envelope + nascimento conferem -> senha nova e entra (migração 027).
      if (!dateOk(body?.nascimento) || !pinOk(body?.pin))
        return json({ status: "nao_confere" });
      const { data, error } = await admin.rpc("fiel_reset_self", {
        p_code: envelope,
        p_birthday: body.nascimento,
        p_pin: body.pin,
      });
      if (error) throw error;
      if (data.status !== "ok") return json({ status: data.status });
      return json(await session(data));
    }
    if (action === "entrar") {
      if (!pinOk(body?.pin)) return json({ status: "nao_confere" });
      const { data, error } = await admin.rpc("fiel_pin_login", {
        p_code: envelope,
        p_pin: body.pin,
      });
      if (error) throw error;
      if (data.status !== "ok") return json({ status: data.status, until: data.until });
      return json(await session(data));
    }
    return json({ error: "Ação desconhecida" }, 400);
  } catch (e) {
    console.error("fiel-acesso", e);
    return json({ status: "erro" }, 500);
  }
});
