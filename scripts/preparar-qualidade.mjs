// Banco da QUALIDADE (20/12/2026, decisão do Douglas): separado da produção e só com dados FICTÍCIOS.
// Mora no projeto "banco-principal", ao lado da Frota (schema frota) e do Studio Print (public.sp_*).
// Monta dados-privados/qualidade/INSTALACAO-QUALIDADE.sql (fora do git): estrutura das migrações + exemplos.
// Não acessa banco nenhum. Tudo numa transação: se algo falhar, nada fica pela metade.
//   node scripts/preparar-qualidade.mjs [última migração, ex.: 042]
import { readFileSync, writeFileSync, readdirSync, mkdirSync } from "node:fs";
import { staffPassword } from "../supabase/functions/_shared/staff-login.js";

const root = new URL("../", import.meta.url), last = process.argv[2] || "999";
export const QUALITY_REF = "chnebivdbwabitgvmkat";
const uid = (n) => `c0a11dad-0000-4000-8000-${String(n).padStart(12, "0")}`;
const q = (v) => (v == null ? "null" : `'${String(v).replaceAll("'", "''")}'`);

const guard = `begin;
set local statement_timeout = '120s';
do $guard$ begin
 if to_regclass('public.sp_empresas') is null or to_regnamespace('frota') is null then
  raise exception 'Este não é o banco da qualidade (banco-principal). Nada foi feito.';
 end if;
 if to_regclass('public.profiles') is not null or to_regclass('public.parishioners') is not null or to_regnamespace('capela_private') is not null then
  raise exception 'A Capela já está instalada aqui. Aplique só as migrações pendentes.';
 end if;
end $guard$;
-- O banco-principal libera tabela e função nova para todos; o da Capela não. Iguala durante a instalação,
-- senão um erro de permissão passaria na qualidade e só apareceria na produção. Volta ao normal no fim.
alter default privileges in schema public revoke all on tables from anon, authenticated, service_role;
alter default privileges in schema public grant truncate, references, trigger on tables to anon, authenticated, service_role;
alter default privileges in schema public revoke all on sequences from anon, authenticated, service_role;
alter default privileges in schema public revoke all on functions from anon, authenticated, service_role;
`;
const restore = `
alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
alter default privileges in schema public grant all on sequences to anon, authenticated, service_role;
alter default privileges in schema public grant all on functions to anon, authenticated, service_role;
`;
const names = readdirSync(new URL("supabase/migrations/", root)).filter((n) => /^\d+.*\.sql$/.test(n) && n.slice(0, 3) <= last).sort();
const migrations = names.map((n) => `\n-- Migração: ${n}\n` + readFileSync(new URL("supabase/migrations/" + n, root), "utf8").replace(/^\s*(begin|commit);\s*$/gim, "")).join("\n");

// Contas de teste. As senhas são sorteadas agora e ficam só em dados-privados (fora do git).
const accounts = [
  [1, "adm.teste", "Administrador Teste", "admin"],
  [2, "pastoral.teste", "Pastoral Teste", "agente_pastoral"],
  [3, "tesouraria.teste", "Tesouraria Teste", "tesouraria"],
].map(([n, login, name, role]) => ({ id: uid(n), login, name, role, pass: staffPassword() }));
const users = accounts.map((a) => `
insert into auth.users(instance_id,id,aud,role,email,encrypted_password,email_confirmed_at,raw_app_meta_data,raw_user_meta_data,created_at,updated_at,confirmation_token,recovery_token,email_change,email_change_token_new)
 values('00000000-0000-0000-0000-000000000000','${a.id}','authenticated','authenticated','${a.login}@equipe.invalid',extensions.crypt('${a.pass}',extensions.gen_salt('bf')),now(),'{"provider":"email","providers":["email"]}',jsonb_build_object('full_name',${q(a.name)},'equipe',true),now(),now(),'','','','');
insert into auth.identities(id,provider_id,user_id,identity_data,provider,last_sign_in_at,created_at,updated_at)
 values(gen_random_uuid(),'${a.id}','${a.id}',jsonb_build_object('sub','${a.id}','email','${a.login}@equipe.invalid','email_verified',true),'email',now(),now(),now());
update public.profiles set name=${q(a.name)},login='${a.login}',role='${a.role}',approved=true,must_change_password=false where id='${a.id}';`).join("");

// Pessoas inventadas. Telefone com 0000 no meio: não existe, então nenhuma mensagem chega a alguém.
const first = ["Ana", "Bruno", "Célia", "Davi", "Elisa", "Fábio", "Glória", "Hugo", "Inês", "Jonas", "Lúcia", "Mário", "Nair", "Otávio", "Paula", "Raul", "Sônia"];
const people = [
  ["9999", "Dizimista Teste Um"], ["9998", "Dizimista Teste Dois"], ["9997", "Dizimista Teste Três"],
  ...first.map((n, i) => [String(9101 + i), `${n} Exemplo Fictício`]),
].map(([code, name], i) => ({ id: uid(100 + i), code, name, birthday: `${1948 + i * 2}-${String((i % 12) + 1).padStart(2, "0")}-${String((i % 27) + 1).padStart(2, "0")}`, phone: `449000000${String(i).padStart(2, "0")}` }));
const seed = `
-- Dados fictícios. A "sessão" abaixo só identifica o autor dos registros e acaba com a transação.
select set_config('request.jwt.claim.sub','${accounts[0].id}',true), set_config('request.jwt.claims','{"sub":"${accounts[0].id}","role":"authenticated"}',true);
${users}
insert into public.community_settings(id,pix_key,pix_name,pix_city,parish_percent) values(1,'teste@exemplo.invalid','CAPELA TESTE','PALOTINA',60)
 on conflict(id) do update set pix_key=excluded.pix_key,pix_name=excluded.pix_name,pix_city=excluded.pix_city;
insert into public.parishioners(id,external_code,name,birthday,phone,address,city,created_by) values
${people.map((p) => ` ('${p.id}','${p.code}',${q(p.name)},'${p.birthday}','${p.phone}','Rua de Teste, 100','Palotina','${accounts[0].id}')`).join(",\n")};
-- Dízimos dos últimos 3 meses e algumas ofertas, sempre relativos ao dia da instalação.
insert into public.contributions(kind,amount,paid_on,competence,parishioner_id,user_id,status,method)
select 'Dízimo', 30 + (n % 6) * 10, d, to_char(d,'YYYY-MM'), id, '${accounts[1].id}', 'Confirmado', case when n % 3 = 0 then 'Pix' else 'Dinheiro' end
from (select id, row_number() over (order by external_code) n from public.parishioners) p
cross join lateral (select greatest(date_trunc('month',current_date)::date, current_date - 3) - (m || ' months')::interval as t from generate_series(0,2) m) x
cross join lateral (select x.t::date d) y where (n + extract(month from d)::int) % 4 <> 0;
insert into public.contributions(kind,amount,paid_on,competence,user_id,status,method)
select k, v, current_date - dias, to_char(current_date - dias,'YYYY-MM'), '${accounts[2].id}', 'Confirmado', 'Dinheiro'
from (values ('Oferta',184.50,1),('Oferta',212.00,8),('Contribuição',500.00,12)) o(k,v,dias);
insert into public.cash_expenses(spent_on,amount,category,description,created_by) values(current_date - 2,89.90,'Limpeza','Material de limpeza (teste)','${accounts[2].id}');
insert into public.events(title,type,date,start_time,end_time,status,created_by,creator_name)
select case when w % 2 = 0 then 'Missa' else 'Culto da Palavra' end, case when w % 2 = 0 then 'Missa' else 'Culto da Palavra' end,
 current_date + ((6 - extract(dow from current_date)::int + 7) % 7) + w * 7, '19:30','20:30','Confirmado','${accounts[0].id}','Administrador Teste' from generate_series(0,5) w;
-- Quatro avisos no MESMO dia, de propósito: é o caso que o mural precisa resolver.
insert into public.announcements(title,body,category,created_by,created_at,starts_on,ends_on)
select t, b, c, '${accounts[0].id}', now() - (h || ' minutes')::interval, current_date, current_date + 14 from (values
 ('Horário da Missa de sábado','A Missa deste sábado começa às 19h30. (Aviso de teste)','Aviso',5),
 ('Mutirão de limpeza','Encontro às 8h na capela. Traga luvas. (Aviso de teste)','Comunicado',35),
 ('Promoção da pizza','Reserve a sua com a equipe até sexta. (Aviso de teste)','Promoção',70),
 ('Encontro de famílias','Domingo às 15h no salão. (Aviso de teste)','Evento',110)) a(t,b,c,h);
do $conf$ begin
 if (select count(*) from public.profiles where role in ('admin','agente_pastoral','tesouraria') and approved) < 3 then raise exception 'Contas de teste incompletas'; end if;
 if exists(select 1 from public.parishioners where external_code !~ '^9') then raise exception 'Cadastro fora da faixa de teste'; end if;
end $conf$;
`;
const dir = new URL("dados-privados/qualidade/", root);
mkdirSync(dir, { recursive: true });
writeFileSync(new URL("INSTALACAO-QUALIDADE.sql", dir), guard + migrations + restore + seed + "\ncommit;\n");
writeFileSync(new URL("ACESSOS-QUALIDADE.txt", dir), "Acessos de TESTE da Qualidade (dados fictícios). Entrar em \"Área da equipe\".\n\n" + accounts.map((a) => `${a.name}: usuário ${a.login}  senha ${a.pass}`).join("\n") + "\n");
console.log(`Instalação da qualidade preparada: ${names.length} migrações (até ${names.at(-1)}), ${people.length} pessoas fictícias.`);
