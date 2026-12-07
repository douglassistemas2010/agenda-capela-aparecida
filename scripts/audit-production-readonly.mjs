// Inspeção somente leitura do projeto Supabase dedicado. Não imprime credenciais
// nem consulta nomes, documentos, contatos ou valores financeiros individuais.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
const root=new URL('../',import.meta.url);
const env=(name)=>Object.fromEntries(readFileSync(new URL(name,root),'utf8').split(/\r?\n/).filter(l=>l.includes('=')&&!l.trim().startsWith('#')).map(l=>{const i=l.indexOf('=');return [l.slice(0,i).trim(),l.slice(i+1).trim().replace(/^['"]|['"]$/g,'')];}));
const pub=env('.env'),secret=env('.env.supabase');
const rawSecret=readFileSync(new URL('.env.supabase',root),'utf8').trim();
const token=secret.SUPABASE_ACCESS_TOKEN || Object.entries(secret).find(([k])=>/TOKEN/.test(k))?.[1] || (/^sbp_[A-Za-z0-9]+$/.test(rawSecret)?rawSecret:null);
if(!token) throw Error('Token de gerenciamento local indisponível');
const sql=`begin read only;
select 'functions' section, jsonb_agg(jsonb_build_object('name',p.proname,'definition',pg_get_functiondef(p.oid))) data
from pg_proc p join pg_namespace n on n.oid=p.pronamespace
where n.nspname='public' and p.proname in ('protect_parishioner_link','link_parishioner_account','fiel_pin_login','fiel_set_pin','fiel_reset_self','fiel_link_user','my_profile','my_profile_save','is_member','close_month','reopen_month','test_pin_change')
union all
select 'policies',jsonb_agg(to_jsonb(x)) from (select tablename,policyname,cmd,qual,with_check from pg_policies where schemaname='public' and tablename in ('contributions','cash_expenses','parishioners','membership_requests')) x
union all
select 'cash_expense_triggers',coalesce(jsonb_agg(jsonb_build_object('name',tgname,'definition',pg_get_triggerdef(oid))),'[]') from pg_trigger where tgrelid='public.cash_expenses'::regclass and not tgisinternal
union all
select 'aggregates',jsonb_build_object('privileged_accounts_linked_to_parishioners',(select count(*) from parishioners q join profiles p on p.id=q.linked_user_id where p.role<>'dizimista'),'test_envelope_present',exists(select 1 from parishioners where external_code='9999'),'duplicate_cpf_groups',(select count(*) from (select cpf from parishioners where cpf is not null group by cpf having count(*)>1) c),'whatsapp_matches_documented_simulation',coalesce((select whatsapp='5544900000000' from community_settings where id=1),false))
union all
select 'indexes',jsonb_agg(to_jsonb(x)) from (select tablename,indexdef from pg_indexes where schemaname='public' and tablename in ('contributions','parishioners','fiel_attempts','cash_expenses')) x;
rollback;`;
const response=await fetch('https://api.supabase.com/v1/projects/eaxmgxoprvyfxnbbyize/database/query',{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify({query:sql}),signal:AbortSignal.timeout(30000)});
if(!response.ok) throw Error('Consulta de catálogo: HTTP '+response.status);
const catalog=await response.json();
const checks=[];
for(const path of ['/auth/v1/settings','/rest/v1/events?select=id&limit=1','/rest/v1/profiles?select=id&limit=1','/rest/v1/cash_expenses?select=id&limit=1']){
 const r=await fetch(pub.VITE_SUPABASE_URL+path,{headers:{apikey:pub.VITE_SUPABASE_ANON_KEY},signal:AbortSignal.timeout(10000)});
 const b=await r.json();checks.push({path,status:r.status,...(path.startsWith('/auth/')?{emailEnabled:b.external?.email,autoconfirm:b.mailer_autoconfirm,signupDisabled:b.disable_signup}:{})});
}
const published=await fetch('https://douglassistemas2010.github.io/agenda-capela-aparecida/',{signal:AbortSignal.timeout(10000)});
const html=await published.text();
const assets=[...html.matchAll(/(?:src|href)="([^"\s]+\.(?:js|css))"/g)].map(m=>m[1]);
const output={catalog,checks,published:{status:published.status,assets}};
const dir=new URL('docs/auditoria-2026-12-07/',root);mkdirSync(dir,{recursive:true});
writeFileSync(new URL('producao-somente-leitura.json',dir),JSON.stringify(output,null,2)+'\n');
console.log(JSON.stringify({sections:catalog.map(s=>s.section),aggregates:catalog.find(s=>s.section==='aggregates')?.data,checks,published:output.published},null,2));
