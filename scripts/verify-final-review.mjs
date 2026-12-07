// Somente leitura; as chamadas públicas usam dados inválidos ou não autenticados.
import assert from "node:assert/strict";
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
const root = new URL("../", import.meta.url), ref = "eaxmgxoprvyfxnbbyize";
const env = Object.fromEntries(readFileSync(new URL(".env", root), "utf8").split(/\r?\n/).filter((l) => l.includes("=") && !l.startsWith("#")).map((l) => { const i = l.indexOf("="); return [l.slice(0, i), l.slice(i + 1).replace(/^['"]|['"]$/g, "")]; }));
const raw = readFileSync(new URL(".env.supabase", root), "utf8").trim();
const token = raw.startsWith("sbp_") ? raw : raw.match(/SUPABASE_ACCESS_TOKEN\s*=\s*['"]?([^'"\s]+)/)?.[1];
const query = `begin read only;select jsonb_build_object(
 'sessionValidation',to_regprocedure('public.capela_session_valid()') is not null,
 'sessionReadPermission',has_table_privilege('postgres','auth.sessions','select'),
 'sessionRevokePermission',has_table_privilege('postgres','auth.sessions','delete'),
 'testPinRemoved',to_regprocedure('public.test_pin_change(text)') is null,
 'privateRpcNotExecutable',not has_function_privilege('authenticated','capela_private.my_profile()','execute'),
 'anonymousRequestInsertDenied',not has_table_privilege('anon','public.membership_requests','insert'),
 'cpfUnique',exists(select 1 from pg_indexes where schemaname='public' and indexname='parishioners_cpf_unique'),
 'linkedAccountUnique',exists(select 1 from pg_indexes where schemaname='public' and indexname='parishioners_linked_account_unique'),
 'cashAudit',exists(select 1 from pg_trigger where tgrelid='public.cash_expenses'::regclass and tgname='audit_cash_expense'),
 'cashAuditPrivacy',exists(select 1 from pg_policies where schemaname='public' and tablename='audit_log' and policyname='audit_log_read' and qual like '%entity%despesa%'),
 'cashAuthorDeletePolicy',exists(select 1 from pg_policies where schemaname='public' and tablename='cash_expenses' and policyname='cash_expenses_delete' and qual like '%created_by%'),
 'agendaRealtime',exists(select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='events')) checks;rollback;`;
const r = await fetch(`https://api.supabase.com/v1/projects/${ref}/database/query`, { method: "POST", headers: { Authorization: "Bearer " + token, "Content-Type": "application/json" }, body: JSON.stringify({ query }), signal: AbortSignal.timeout(30000) });
if (!r.ok) throw Error("Falha na verificação do catálogo: HTTP " + r.status);
const checks = (await r.json())[0].checks;
for (const [name, ok] of Object.entries(checks)) assert.equal(ok, true, name);
const headers = { apikey: env.VITE_SUPABASE_ANON_KEY, "Content-Type": "application/json" };
const endpoints = [];
for (const [name, method, body, expected] of [["fiel-acesso", "POST", { envelope: "" }, 200], ["pedido-dizimista", "GET", null, 405], ["send-push", "POST", { campaign_id: crypto.randomUUID() }, 401]]) {
 const res = await fetch(`${env.VITE_SUPABASE_URL}/functions/v1/${name}`, { method, headers, body: body ? JSON.stringify(body) : undefined, signal: AbortSignal.timeout(15000) });
 assert.equal(res.status, expected, name);
 endpoints.push({ name, status: res.status });
}
const preflight = await fetch(`${env.VITE_SUPABASE_URL}/functions/v1/send-push`, { method: "OPTIONS", headers: { Origin: "https://douglassistemas2010.github.io", "Access-Control-Request-Headers": "authorization,apikey,content-type,x-client-info" } });
assert.ok(preflight.headers.get("Access-Control-Allow-Headers")?.includes("x-client-info"));
const localHtml = readFileSync(new URL("dist/index.html", root), "utf8");
const mainAsset = localHtml.match(/src="([^"\s]+\.js)"/)[1];
const entries = [];
for (const role of ["adm", "pastoral", "tesouraria", "dizimista"]) {
 const res = await fetch(`https://douglassistemas2010.github.io/agenda-capela-aparecida/?visao=${role}`, { headers: { "Cache-Control": "no-cache" }, signal: AbortSignal.timeout(10000) });
 const html = await res.text();
 entries.push({ role, status: res.status, latestBuild: html.includes(mainAsset), observedAsset: html.match(/src="([^"\s]+\.js)"/)?.[1] || null });
}
const output = { checkedAt: new Date().toISOString(), checks, endpoints, cors: true, mainAsset, entries };
const dir = new URL("docs/auditoria-2026-12-07/", root); mkdirSync(dir, { recursive: true });
writeFileSync(new URL("verificacao-apos-ajustes.json", dir), JSON.stringify(output, null, 2) + "\n");
console.log(JSON.stringify(output, null, 2));
if (entries.some((e) => e.status !== 200 || !e.latestBuild)) process.exitCode = 2;
