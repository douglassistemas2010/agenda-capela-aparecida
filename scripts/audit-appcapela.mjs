// Diagnóstico isolado: somente dados fictícios em PostgreSQL PGlite em memória.
// Não carrega credenciais, não acessa produção e não altera os fontes do app.
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, writeFileSync, mkdirSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import { btree_gist } from '@electric-sql/pglite/contrib/btree_gist';
import { pgcrypto } from '@electric-sql/pglite/contrib/pgcrypto';
import { monthRows } from '../src/tithe-month.js';
import { cashCsv } from '../src/cash.js';
const root = new URL('../', import.meta.url);
const db = new PGlite({ extensions: { btree_gist, pgcrypto } });
const results = [];
const ids = Object.fromEntries(['admin', 'pastoral', 'treasury', 'fiel', 'other'].map((k, i) => [k, `00000000-0000-4000-8000-${String(i+1).padStart(12,'0')}`]));
async function as(who, fn, role = 'authenticated') {
  await db.query("select set_config('request.jwt.claim.sub',$1,false)", [ids[who] || who]);
  await db.exec(`set role ${role}`);
  try { return await fn(); } finally { await db.exec('reset role'); }
}
async function check(name, fn) {
  try { results.push({ name, ...await fn() }); }
  catch (e) { results.push({ name, diagnosticError: e.message }); }
}
try {
  await db.exec(`create role anon; create role authenticated; create role service_role bypassrls;
    create schema auth; create schema storage; create schema extensions;
    create extension pgcrypto;
    create table auth.users(id uuid primary key,email text,raw_user_meta_data jsonb default '{}',email_confirmed_at timestamptz);
    create table auth.sessions(id uuid primary key default gen_random_uuid(),user_id uuid);
    create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
    create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);
    create table storage.objects(id uuid primary key default gen_random_uuid(),bucket_id text references storage.buckets,name text);
    create function storage.foldername(text) returns text[] language sql immutable as $$select string_to_array($1,'/')$$;
    alter table storage.objects enable row level security;
    grant usage on schema public,auth,storage,extensions to authenticated,anon,service_role;
    grant all on storage.objects to authenticated,service_role;
    alter default privileges in schema public grant all on tables to authenticated,service_role;
    create publication supabase_realtime;`);
  const migrations = readdirSync(new URL('supabase/migrations/',root)).filter(n => n.endsWith('.sql')).sort();
  for (const name of migrations) await db.exec(readFileSync(new URL('supabase/migrations/'+name,root),'utf8'));
  results.push({ name: 'migrations', applied: migrations.length, last: migrations.at(-1) });
  for (const [key, role] of Object.entries({admin:'admin',pastoral:'agente_pastoral',treasury:'tesouraria',fiel:'dizimista',other:'dizimista'})) {
    await db.query('insert into auth.users(id,email,email_confirmed_at) values($1,$2,now())',[ids[key],key+'@example.test']);
    await db.query('update profiles set role=$1,approved=true where id=$2',[role,ids[key]]);
  }
  const person = (await db.query("insert into parishioners(name,external_code,birthday,created_by) values('Pessoa fictícia','AUDIT1','1980-01-01',$1) returning id",[ids.admin])).rows[0].id;
  const insertIncome = (kind='Oferta') => db.query("insert into contributions(kind,amount,paid_on,competence,method,status) values($1,10,current_date,to_char(current_date,'YYYY-MM'),'Dinheiro','Confirmado') returning id",[kind]);
  await check('pastoral_can_link_administrator', async () => {
    await as('pastoral', () => db.query('update parishioners set linked_user_id=$1 where id=$2',[ids.admin,person]));
    const r = await as('admin', () => db.query("select fiel_set_pin('AUDIT1','1980-01-01','1234') r"),'service_role');
    assert.equal(r.rows[0].r.user_id,ids.admin);
    return { bug: true, linkedRole: 'admin', accessRpcReturnsLinkedAdministrator: true };
  });
  await db.query('update parishioners set linked_user_id=$1 where id=$2',[ids.fiel,person]);
  await check('treasury_insert_and_isolation', async () => {
    await as('admin', () => insertIncome('Dízimo'));
    const x = await as('treasury', () => insertIncome());
    const tithe = await as('treasury', () => db.query("select id from contributions where kind='Dízimo'"));
    const people = await as('treasury', () => db.query('select id from parishioners'));
    return { bug: false, inserted: !!x.rows[0], visibleTithes: tithe.rows.length, visiblePeople: people.rows.length };
  });
  await check('revoked_fiel_can_read_and_write_profile', async () => {
    await db.query('update profiles set approved=false where id=$1',[ids.fiel]);
    const r = await as('fiel', () => db.query("select my_profile() r, my_profile_save(null,null,'Rua de teste',null,null) s"));
    await db.query('update profiles set approved=true where id=$1',[ids.fiel]);
    return { bug: !!r.rows[0].r && r.rows[0].s.status === 'ok', profileReadable: !!r.rows[0].r, saveStatus:r.rows[0].s.status };
  });
  await check('cpf_duplicate_allowed_by_staff', async () => {
    await as('pastoral', () => db.query('update parishioners set cpf=$1 where id=$2',['52998224725',person]));
    await as('pastoral', () => db.query("insert into parishioners(name,cpf) values('Outra pessoa fictícia','52998224725')"));
    return { bug: true, rowsWithSameCpf: Number((await db.query("select count(*) n from parishioners where cpf='52998224725'")).rows[0].n) };
  });
  await check('same_account_can_be_linked_to_multiple_people', async () => {
    await as('pastoral', () => db.query("insert into parishioners(name,linked_user_id) values('Segundo vínculo fictício',$1)",[ids.fiel]));
    return {bug:true,linkedPeople:Number((await db.query('select count(*) n from parishioners where linked_user_id=$1',[ids.fiel])).rows[0].n)};
  });
  await check('treasury_expense_deletion_has_no_audit', async () => {
    const x = await as('treasury', () => db.query("insert into cash_expenses(spent_on,amount,category,description) values(current_date,10,'Outros','Despesa fictícia') returning id"));
    const id=x.rows[0].id;
    await as('treasury', () => db.query('delete from cash_expenses where id=$1',[id]));
    const n=Number((await db.query('select count(*) n from audit_log where row_id=$1',[id])).rows[0].n);
    return { bug: n===0, auditRows:n };
  });
  await check('treasury_can_delete_other_users_expenses', async () => {
    const x = await as('admin', () => db.query("insert into cash_expenses(spent_on,amount,category,description) values(current_date,15,'Outros','Despesa do administrador') returning id"));
    const gone = await as('treasury', () => db.query('delete from cash_expenses where id=$1 returning id',[x.rows[0].id]));
    return { bug: gone.rows.length>0, deleted: gone.rows.length };
  });
  await check('reset_self_does_not_revoke_sessions', async () => {
    await db.query('insert into auth.sessions(user_id) values($1)',[ids.fiel]);
    const r = await as('fiel', () => db.query("select fiel_reset_self('AUDIT1','1980-01-01','9876') r"),'service_role');
    const n=Number((await db.query('select count(*) n from auth.sessions where user_id=$1',[ids.fiel])).rows[0].n);
    return { bug: r.rows[0].r.status==='ok' && n>0, resetStatus:r.rows[0].r.status, remainingSessions:n };
  });
  await check('public_membership_request_has_no_quota', async () => {
    await as('fiel', () => db.exec("insert into membership_requests(name,phone) select 'Pedido fictício','44999999999' from generate_series(1,25)"),'anon');
    return { bug: true, anonymousRequestsInOneStatement:Number((await db.query('select count(*) n from membership_requests')).rows[0].n) };
  });
} finally { await db.close(); }

// LocalStorage e rede simulados, usando o módulo original sem alterações.
const mem=new Map();
globalThis.localStorage={getItem:k=>mem.get(k)??null,setItem:(k,v)=>mem.set(k,v),removeItem:k=>mem.delete(k)};
Object.defineProperty(globalThis,'navigator',{value:{onLine:true},configurable:true});
const q=await import('../src/offline-queue.js');
await check('report_uses_different_month_than_finance',async()=>{
  const p={id:'R',kind:'Dízimo',status:'Confirmado',amount:10,method:'Dinheiro',paid_on:'2026-12-01',competence:'2026-11'};
  return {bug:true,financeDecember:monthRows([p],[],[],'2026-12').length,reportDecember:[p].filter(x=>x.competence.startsWith('2026-12')).length};
});
await check('csv_keeps_formula_prefix',async()=>{
  const s=cashCsv([{date:'2026-12-01',type:'out',title:'=1+1',sub:'Outros',method:'Dinheiro',amount:1}],{label:'teste',m:{opening:0,income:0,out:1,balance:-1}});
  return {bug:s.includes('"=1+1"'),formulaPreserved:s.includes('"=1+1"')};
});
await check('queue_loses_item_added_during_flush',async()=>{
  q.enqueue({id:'A'});
  let release;
  const gate=new Promise(r=>release=r);
  const sending=q.flush({from:()=>({insert:async()=>{await gate;return {error:null};}})});
  q.enqueue({id:'B'});release();await sending;
  return {bug:!q.queued().some(r=>r.id==='B'), remaining:q.queued().map(r=>r.id)};
});
await check('queue_reports_saved_when_storage_fails',async()=>{
  mem.clear();navigator.onLine=false;
  localStorage.setItem=()=>{throw Error('quota');};
  const result=await q.insertOrQueue(null,{id:'LOST'});
  return {bug:result==='fila' && !q.queued().length,result,persisted:q.queued().length};
});
const dir=new URL('docs/auditoria-2026-12-07/',root);mkdirSync(dir,{recursive:true});
writeFileSync(new URL('reproducoes.json',dir),JSON.stringify(results,null,2)+'\n');
console.log(JSON.stringify(results,null,2));
if(results.some(r=>r.diagnosticError)) process.exitCode=1;
