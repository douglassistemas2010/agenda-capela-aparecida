-- Diagnóstico somente leitura no projeto eaxmgxoprvyfxnbbyize.
-- Não retorna cadastros, contribuições, senhas ou chaves.
select c.relname as tabela, c.relrowsecurity as rls,
 has_table_privilege('authenticated',c.oid,'SELECT') as leitura_autenticada,
 has_table_privilege('anon',c.oid,'SELECT') as leitura_anonima
from pg_class c join pg_namespace n on n.oid=c.relnamespace
where n.nspname='public' and c.relkind='r' order by c.relname;

select conname,pg_get_constraintdef(oid) as definicao
from pg_constraint
where conrelid in ('public.profiles'::regclass,'public.notification_campaigns'::regclass)
and contype='c';

select tablename,policyname,cmd,roles,qual,with_check
from pg_policies where schemaname in ('public','storage') order by tablename,policyname;

select p.proname,pg_get_functiondef(p.oid) as definicao
from pg_proc p join pg_namespace n on n.oid=p.pronamespace
where n.nspname='public' and p.proname in
 ('has_role','is_member','handle_new_user','bootstrap_owner','manage_member');

select tgname,pg_get_triggerdef(oid) as definicao
from pg_trigger where tgrelid='auth.users'::regclass and not tgisinternal;

select id,public,file_size_limit,allowed_mime_types from storage.buckets where id='receipts';

select exists(select 1 from auth.users
 where lower(email)='douglas_sistemas2010@hotmail.com') as proprietario_cadastrado,
exists(select 1 from auth.users
 where lower(email)='douglas_sistemas2010@hotmail.com'
 and email_confirmed_at is not null) as email_confirmado,
exists(select 1 from public.profiles p join auth.users u on u.id=p.id
 where lower(u.email)='douglas_sistemas2010@hotmail.com'
 and u.email_confirmed_at is not null and p.role='admin' and p.approved)
 as administrador_pronto;
