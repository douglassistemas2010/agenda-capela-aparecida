// Operação restrita ao Supabase dedicado. Sem flags: somente pré-verificação.
// --apply: backup privado + migração validada. --functions: publica só as três funções.
// --queue: ativa processador de avisos JÁ enfileirados, sem criar campanhas.
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { fileURLToPath } from "node:url";
const root = new URL("../", import.meta.url), ref = "eaxmgxoprvyfxnbbyize";
const tokenFile = readFileSync(new URL(".env.supabase", root), "utf8").trim();
const token = tokenFile.startsWith("sbp_") ? tokenFile : tokenFile.match(/SUPABASE_ACCESS_TOKEN\s*=\s*['"]?([^'"\s]+)/)?.[1];
if (!token) throw Error("Credencial local indisponível");
const secrets = [token];
const redact = (s) => secrets.reduce((text, secret) => text.replaceAll(secret, "[oculto]"), String(s));
async function api(path, body, method = body ? "POST" : "GET") {
  const r = await fetch(`https://api.supabase.com/v1/projects/${ref}${path}`, { method, headers: { Authorization: "Bearer " + token, "Content-Type": "application/json" }, body: body ? JSON.stringify(body) : undefined, signal: AbortSignal.timeout(60000) });
  const text = await r.text();
  if (!r.ok) throw Error(redact(`HTTP ${r.status} ${path}: ${text.slice(0, 900)}`));
  return text ? JSON.parse(text) : null;
}
const sql = (query) => api("/database/query", { query });
const check = async () => (await sql(`begin read only;select jsonb_build_object(
 'ready',to_regprocedure('public.capela_session_valid()') is not null,
 'invalidCpf',(select count(*) from parishioners where cpf is not null and not cpf_valid(cpf)),
 'duplicateCpf',(select count(*) from (select cpf from parishioners where cpf is not null group by cpf having count(*)>1) x),
 'duplicateLinks',(select count(*) from (select linked_user_id from parishioners where linked_user_id is not null group by linked_user_id having count(*)>1) x),
 'privilegedLinks',(select count(*) from parishioners q join profiles p on p.id=q.linked_user_id where p.role<>'dizimista'),
 'roles',(select jsonb_agg(to_jsonb(x)) from (select role,approved,count(*)::int total from profiles group by role,approved order by role,approved) x),
 'cron',exists(select 1 from pg_extension where extname='pg_cron'),
 'net',exists(select 1 from pg_extension where extname='pg_net'),
 'vault',exists(select 1 from pg_extension where extname='supabase_vault')) state;rollback;`))[0].state;

if (process.argv.includes("--apply")) {
  const before = await check();
  if ([before.invalidCpf, before.duplicateCpf, before.duplicateLinks, before.privilegedLinks].some(Number)) throw Error("Pré-verificação exige revisão dos dados existentes. Nenhuma migração aplicada.");
  if (!before.ready) {
    const tables = ["profiles", "parishioners", "contributions", "cash_expenses", "audit_log", "fiel_access", "fiel_attempts", "membership_requests", "month_closings", "month_closing_items", "notification_campaigns"];
    const backup = await sql("begin read only;" + tables.map((t) => `select '${t}' as name,coalesce(jsonb_agg(to_jsonb(t)),'[]') as records from public.${t} t`).join(" union all ") + ";rollback;");
    const dir = new URL("dados-privados/backups/", root); mkdirSync(dir, { recursive: true });
    const file = new URL("antes-revisao-final-" + new Date().toISOString().replace(/[:.]/g, "-") + ".json", dir);
    writeFileSync(file, JSON.stringify({ at: new Date().toISOString(), project: ref, tables: backup }, null, 2));
    console.log("Backup privado salvo em dados-privados/backups.");
    await sql(readFileSync(new URL("supabase/migrations/030_revisao_final_seguranca.sql", root), "utf8"));
    console.log("Migração 030 aplicada.");
  } else console.log("Migração 030 já presente; nenhuma reaplicação.");
  // Ajuste idempotente de política; não modifica registros existentes.
  await sql(readFileSync(new URL("supabase/migrations/031_privacidade_auditoria_caixa.sql", root), "utf8"));
  console.log("Política 031 de privacidade do histórico do caixa aplicada.");
}
if (process.argv.includes("--functions")) {
  if (!(await check()).ready) throw Error("Aplique e valide 030 antes das funções.");
  const result = spawnSync(process.execPath, ["node_modules/supabase/dist/supabase.js", "functions", "deploy", "fiel-acesso", "pedido-dizimista", "send-push", "--remote=" + ref, "--use-api", "--yes"], { cwd: fileURLToPath(root), env: { ...process.env, SUPABASE_ACCESS_TOKEN: token }, encoding: "utf8", windowsHide: true, timeout: 240000 });
  console.log(redact(result.stdout || ""));
  if (result.status !== 0) throw Error(redact((result.stderr || result.error?.message || "Falha na publicação das funções").slice(-2500)));
  console.log("Funções publicadas no projeto dedicado.");
}
if (process.argv.includes("--queue")) {
  if (!(await check()).ready) throw Error("Aplique 030 primeiro.");
  const pending = (await sql("begin read only;select count(*)::int n from public.notification_campaigns where status in ('queued','processing');rollback;"))[0].n;
  if (pending) throw Error("Há campanhas anteriores pendentes. O processador não foi ativado para evitar disparar mensagens antigas.");
  const secret = randomBytes(32).toString("hex"); secrets.push(secret);
  await api("/secrets", [{ name: "NOTIFICATION_QUEUE_SECRET", value: secret }]);
  // Chave exclusiva da fila: preserva o segredo e as rotinas anteriores.
  await sql(`begin;
    create extension if not exists pg_cron;
    create extension if not exists pg_net with schema extensions;
    do $$declare vid uuid;begin
      select id into vid from vault.secrets where name='capela_push_queue_secret' limit 1;
      if vid is null then perform vault.create_secret('${secret}','capela_push_queue_secret','Processador da fila de avisos');
      else perform vault.update_secret(vid,'${secret}','capela_push_queue_secret','Processador da fila de avisos');end if;
    end $$;
    select cron.schedule('capela-push-queue','* * * * *',$job$
      select net.http_post(url:='https://${ref}.supabase.co/functions/v1/send-push',
        headers:=jsonb_build_object('Content-Type','application/json','x-queue-secret',(select decrypted_secret from vault.decrypted_secrets where name='capela_push_queue_secret' limit 1)),
        body:='{}'::jsonb,timeout_milliseconds:=100000)
      where exists(select 1 from public.notification_campaigns where scheduled_at<=now() and (status='queued' or (status='processing' and processing_started_at<now()-interval '10 minutes')));
    $job$);commit;`);
  console.log("Processador da fila ativado: campanhas existentes, uma verificação por minuto.");
}
const state = await check();
const config = await api("/config/auth");
console.log(JSON.stringify({ state, redirects: { site: config.site_url, allowed: config.uri_allow_list } }, null, 2));
