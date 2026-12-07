-- 030: correções da inspeção. Preserva cadastros, pagamentos e histórico.
-- Equipe: ADM/Pastoral; caixa: ADM/Tesouraria; fiel: somente o próprio cadastro.
begin;

-- Falhar antes de alterar algo se dados antigos precisarem de revisão humana.
do $$ begin
 if exists(select 1 from public.parishioners where linked_user_id is not null group by linked_user_id having count(*)>1)
 then raise exception 'Há contas vinculadas a mais de um cadastro. Revise antes de aplicar 030.'; end if;
 if exists(select 1 from public.parishioners q join public.profiles p on p.id=q.linked_user_id where p.role<>'dizimista')
 then raise exception 'Há vínculo com conta da equipe. Revise antes de aplicar 030.'; end if;
 if exists(select 1 from public.parishioners where cpf is not null and not public.cpf_valid(cpf))
   or exists(select 1 from public.parishioners where cpf is not null group by cpf having count(*)>1)
 then raise exception 'Há CPF inválido ou duplicado. Revise antes de aplicar 030.'; end if;
end $$;
create unique index parishioners_linked_account_unique on public.parishioners(linked_user_id) where linked_user_id is not null;
create unique index parishioners_cpf_unique on public.parishioners(cpf) where cpf is not null;
alter table public.parishioners add constraint parishioners_cpf_valid check(cpf is null or public.cpf_valid(cpf));

-- Tokens de sessões removidas deixam de autorizar as políticas imediatamente.
create function public.capela_session_valid() returns boolean
language plpgsql stable security definer set search_path=public,auth as $$
declare claims jsonb; sid uuid;
begin
 if auth.uid() is null then return false; end if;
 claims := coalesce(nullif(current_setting('request.jwt.claims',true),''),'{}')::jsonb;
 sid := nullif(claims->>'session_id','')::uuid;
 -- Execução SQL de manutenção/testes não tem sessão JWT; a API sempre a informa.
 if sid is null then return true; end if;
 return exists(select 1 from auth.sessions where id=sid and user_id=auth.uid());
end $$;
revoke all on function public.capela_session_valid() from public,anon;
grant execute on function public.capela_session_valid() to authenticated;
create or replace function public.has_role(roles text[]) returns boolean
language sql stable security definer set search_path=public as $$
 select public.capela_session_valid() and exists(select 1 from profiles where id=auth.uid() and approved and
 (role=any(roles) or (role='agente_pastoral' and roles && array['pastoral_dizimo','conselho_administrativo'])))
$$;
create or replace function public.is_member() returns boolean
language sql stable security definer set search_path=public as $$
 select public.has_role(array['admin','agente_pastoral','dizimista'])
$$;

create or replace function public.protect_parishioner_link() returns trigger
language plpgsql security definer set search_path=public as $$
begin
 if tg_op='UPDATE' and new.linked_user_id is not distinct from old.linked_user_id then return new; end if;
 if new.linked_user_id is null then
   if tg_op='INSERT' then return new; end if;
 elsif not exists(select 1 from profiles where id=new.linked_user_id and role='dizimista' and approved) then
   raise exception 'Vincule somente uma conta aprovada de Dizimista.';
 end if;
 if coalesce(current_setting('capela.self_claim',true),'')<>'1'
   and not public.has_role(array['admin','agente_pastoral'])
 then raise exception 'Somente a equipe pode alterar o vínculo.'; end if;
 return new;
end $$;
create or replace function public.link_parishioner_account(p_person_id uuid,p_user_id uuid) returns void
language plpgsql security definer set search_path=public as $$
begin
 if not public.has_role(array['admin','agente_pastoral']) then raise exception 'Acesso negado'; end if;
 update parishioners set linked_user_id=p_user_id where id=p_person_id;
 if not found then raise exception 'Dizimista não encontrado'; end if;
end $$;
-- Um cargo privilegiado também não pode ser atribuído a uma conta já vinculada.
create function public.protect_linked_profile_role() returns trigger
language plpgsql security definer set search_path=public as $$
begin
 if new.role<>'dizimista' and exists(select 1 from parishioners where linked_user_id=new.id)
 then raise exception 'Desvincule o cadastro de dizimista antes de mudar o perfil para equipe.'; end if;
 return new;
end $$;
create trigger protect_linked_profile_role before update of role on public.profiles
for each row execute function public.protect_linked_profile_role();

create or replace function public.fiel_link_user(p_parishioner uuid,p_user uuid) returns void
language plpgsql security definer set search_path=public as $$
declare t parishioners%rowtype;
begin
 select * into t from parishioners where id=p_parishioner and active is not false for update;
 if not found then raise exception 'Cadastro indisponível'; end if;
 if t.linked_user_id is not null and t.linked_user_id<>p_user then raise exception 'Cadastro já vinculado'; end if;
 if not exists(select 1 from profiles where id=p_user and role='dizimista') then raise exception 'Conta incompatível'; end if;
 update profiles set name=t.name,approved=true where id=p_user and role='dizimista';
 perform set_config('capela.self_claim','1',true);
 update parishioners set linked_user_id=p_user where id=t.id;
 perform set_config('capela.self_claim','',true);
end $$;
-- claim_parishioner aprova depois de vincular: antecipar somente dentro da sua transação.
create or replace function public.claim_parishioner(p_code text,p_birthday date) returns text
language plpgsql security definer set search_path=public as $$
declare me uuid:=auth.uid(); target parishioners%rowtype; fails int;
begin
 if me is null or not public.capela_session_valid() or not exists(select 1 from profiles where id=me and role='dizimista') then return 'nao_confere'; end if;
 if exists(select 1 from parishioners where linked_user_id=me) then return 'ja_vinculado'; end if;
 select count(*) into fails from claim_attempts where user_id=me and at>now()-interval '1 day';
 if fails>=5 then return 'bloqueado'; end if;
 select * into target from parishioners where external_code=trim(p_code) and birthday=p_birthday and active is not false for update;
 if not found or target.linked_user_id is not null then
   insert into claim_attempts(user_id) values(me); return 'nao_confere';
 end if;
 update profiles set approved=true where id=me;
 perform set_config('capela.self_claim','1',true);
 update parishioners set linked_user_id=me where id=target.id;
 perform set_config('capela.self_claim','',true);
 return 'ok:'||target.name;
end $$;

-- Mantém as implementações anteriores fora da API e aplica aprovação no invólucro.
create schema if not exists capela_private;
revoke all on schema capela_private from public,anon,authenticated;
alter function public.my_profile() set schema capela_private;
alter function public.my_profile_save(text,text,text,text,date) set schema capela_private;
alter function public.my_pin_change(text) set schema capela_private;
revoke all on function capela_private.my_profile(),capela_private.my_profile_save(text,text,text,text,date),capela_private.my_pin_change(text) from public,anon,authenticated,service_role;
create function public.my_profile() returns json
language plpgsql stable security definer set search_path=public as $$
begin
 if not public.has_role(array['dizimista']) then return null; end if;
 return capela_private.my_profile();
end $$;
create function public.my_profile_save(p_cpf text,p_phone text,p_address text,p_city text,p_birthday date default null) returns json
language plpgsql security definer set search_path=public as $$
begin
 if not public.has_role(array['dizimista']) then return json_build_object('status','negado'); end if;
 return capela_private.my_profile_save(p_cpf,p_phone,p_address,p_city,p_birthday);
exception when unique_violation then return json_build_object('status','cpf_em_uso');
end $$;
create function public.my_pin_change(p_pin text) returns json
language plpgsql security definer set search_path=public,auth as $$
declare result json; sid uuid;
begin
 if not public.has_role(array['dizimista']) then return json_build_object('status','negado'); end if;
 result:=capela_private.my_pin_change(p_pin);
 if result->>'status'='ok' then
   sid:=nullif((coalesce(nullif(current_setting('request.jwt.claims',true),''),'{}')::jsonb)->>'session_id','')::uuid;
   delete from auth.sessions where user_id=auth.uid() and (sid is null or id<>sid);
 end if;
 return result;
end $$;
revoke all on function public.my_profile(),public.my_profile_save(text,text,text,text,date),public.my_pin_change(text) from public,anon;
grant execute on function public.my_profile(),public.my_profile_save(text,text,text,text,date),public.my_pin_change(text) to authenticated;
create or replace function public.my_envelope() returns text
language sql stable security definer set search_path=public as $$
 select external_code from parishioners where linked_user_id=auth.uid() and active is not false and has_role(array['dizimista']) limit 1
$$;
create or replace function public.my_link_status() returns boolean
language sql stable security definer set search_path=public as $$
 select has_role(array['dizimista']) and exists(select 1 from parishioners where linked_user_id=auth.uid() and active is not false)
$$;
-- Recuperação exige liberação da equipe; nascimento sozinho não troca PIN existente.
create or replace function public.fiel_reset_self(p_code text,p_birthday date,p_pin text) returns json
language sql security definer set search_path=public as $$ select json_build_object('status','ajuda_necessaria') $$;
create or replace function public.fiel_reset_pin(p_parishioner uuid) returns void
language plpgsql security definer set search_path=public,auth as $$
declare linked uuid;
begin
 if not has_role(array['admin','agente_pastoral']) then raise exception 'Acesso negado'; end if;
 select linked_user_id into linked from parishioners where id=p_parishioner for update;
 if not found then raise exception 'Cadastro inexistente'; end if;
 update fiel_access set pin_hash=null,fails=0,locked_until=null,updated_at=now() where parishioner_id=p_parishioner;
 delete from fiel_attempts where code=(select upper(trim(external_code)) from parishioners where id=p_parishioner);
 if linked is not null then delete from auth.sessions where user_id=linked; end if;
 insert into audit_log(user_id,user_name,entity,row_id,person_id,action,summary)
 values(auth.uid(),(select name from profiles where id=auth.uid()),'cadastro',p_parishioner,p_parishioner,'liberou acesso','PIN liberado pela equipe; sessões anteriores encerradas');
end $$;
drop function if exists public.test_pin_change(text);

-- Serializa a criação/tentativa do PIN por cadastro; evita corridas entre aparelhos.
create function public.fiel_technical_user(p_parishioner uuid) returns uuid
language sql stable security definer set search_path=public,auth as $$
 select id from auth.users where email='fiel-'||p_parishioner::text||'@dizimista.invalid' limit 1
$$;
revoke all on function public.fiel_technical_user(uuid) from public,anon,authenticated;
grant execute on function public.fiel_technical_user(uuid) to service_role;
create or replace function public.fiel_set_pin(p_code text,p_birthday date,p_pin text) returns json
language plpgsql security definer set search_path=public,extensions as $$
declare r json; pid uuid;
begin
 if coalesce(p_pin,'')!~'^\d{4}$' then return json_build_object('status','pin_invalido'); end if;
 perform 1 from parishioners where upper(trim(external_code))=upper(trim(p_code)) for update;
 r:=public.fiel_check(p_code,p_birthday);
 if r->>'status'<>'ok' then return r; end if;
 pid:=(r->>'id')::uuid;
 if r->>'user_id' is not null and not exists(select 1 from profiles where id=(r->>'user_id')::uuid and approved and role='dizimista') then return json_build_object('status','negado'); end if;
 insert into fiel_access(parishioner_id,pin_hash,fails,locked_until,updated_at)
 values(pid,crypt(p_pin,gen_salt('bf',8)),0,null,now())
 on conflict(parishioner_id) do update set pin_hash=excluded.pin_hash,fails=0,locked_until=null,updated_at=now() where fiel_access.pin_hash is null;
 if not found then return json_build_object('status','tem_pin'); end if;
 return r;
end $$;
create or replace function public.fiel_pin_login(p_code text,p_pin text) returns json
language plpgsql security definer set search_path=public,extensions as $$
declare t parishioners%rowtype; a fiel_access%rowtype;
begin
 select * into t from parishioners where upper(trim(external_code))=upper(trim(coalesce(p_code,''))) and active is not false for update;
 if not found then return json_build_object('status','nao_confere'); end if;
 if t.linked_user_id is not null and not exists(select 1 from profiles where id=t.linked_user_id and role='dizimista' and approved) then return json_build_object('status','negado'); end if;
 select * into a from fiel_access where parishioner_id=t.id for update;
 if not found or a.pin_hash is null then return json_build_object('status','sem_pin'); end if;
 if a.locked_until>now() then return json_build_object('status','bloqueado','until',a.locked_until); end if;
 if coalesce(p_pin,'')!~'^\d{4}$' or crypt(p_pin,a.pin_hash)<>a.pin_hash then
   update fiel_access set fails=fails+1,locked_until=case when fails+1>=10 then now()+interval '24 hours' when fails+1>=5 then now()+interval '15 minutes' else null end where parishioner_id=t.id;
   return json_build_object('status','nao_confere');
 end if;
 update fiel_access set fails=0,locked_until=null where parishioner_id=t.id;
 return json_build_object('status','ok','id',t.id,'name',t.name,'code',t.external_code,'user_id',t.linked_user_id);
end $$;

-- Exclusão e edição do caixa precisam da autoria também no USING.
drop policy cash_expenses_all on public.cash_expenses;
create policy cash_expenses_read on public.cash_expenses for select to authenticated using(has_role(array['admin','tesouraria']));
create policy cash_expenses_insert on public.cash_expenses for insert to authenticated with check(has_role(array['admin','tesouraria']) and created_by=auth.uid());
create policy cash_expenses_update on public.cash_expenses for update to authenticated
 using(has_role(array['admin']) or (has_role(array['tesouraria']) and created_by=auth.uid()))
 with check(has_role(array['admin']) or (has_role(array['tesouraria']) and created_by=auth.uid()));
create policy cash_expenses_delete on public.cash_expenses for delete to authenticated
 using(has_role(array['admin']) or (has_role(array['tesouraria']) and created_by=auth.uid()));
create function public.audit_cash_expense() returns trigger
language plpgsql security definer set search_path=public as $$
declare r cash_expenses%rowtype;
begin
 r:=case when tg_op='DELETE' then old else new end;
 if tg_op='UPDATE' and new.created_by<>old.created_by then raise exception 'A autoria da despesa é protegida'; end if;
 insert into audit_log(user_id,user_name,entity,row_id,action,summary)
 values(auth.uid(),coalesce((select name from profiles where id=auth.uid()),'Equipe'),'despesa',r.id,
 case tg_op when 'INSERT' then 'lançou' when 'DELETE' then 'excluiu' else 'alterou' end,
 r.spent_on::text||' · '||r.category||' · '||r.description||' · R$ '||r.amount::text||' · '||r.method||
 case when tg_op='UPDATE' then ' · antes: '||old.amount::text||' / '||old.description else '' end);
 if tg_op='DELETE' then return old; end if; return new;
end $$;
create trigger audit_cash_expense before insert or update or delete on public.cash_expenses for each row execute function public.audit_cash_expense();
create policy audit_expenses_treasury on public.audit_log for select to authenticated using(entity='despesa' and has_role(array['tesouraria']));

-- Pedidos públicos passam por endpoint que aplica limite por origem e pelo telefone.
drop policy membership_requests_insert on public.membership_requests;
revoke insert on public.membership_requests from anon,authenticated;
grant insert on public.membership_requests to service_role;
create table public.public_request_limits(bucket text not null,at timestamptz not null default now());
create index public_request_limits_bucket_at on public.public_request_limits(bucket,at);
alter table public.public_request_limits enable row level security;
revoke all on public.public_request_limits from public,anon,authenticated;
create function public.take_public_slot(p_bucket text,p_max int,p_seconds int) returns boolean
language plpgsql security definer set search_path=public as $$
begin
 perform pg_advisory_xact_lock(hashtextextended(p_bucket,0));
 if (select count(*) from public_request_limits where bucket=p_bucket and at>now()-make_interval(secs=>p_seconds))>=p_max then return false; end if;
 insert into public_request_limits(bucket) values(p_bucket);
 delete from public_request_limits where at<now()-interval '2 days';
 return true;
end $$;
revoke all on function public.take_public_slot(text,int,int) from public,anon,authenticated;
grant execute on function public.take_public_slot(text,int,int) to service_role;

create index contributions_person_paid on public.contributions(parishioner_id,paid_on desc);
create index contributions_user_paid on public.contributions(user_id,paid_on desc);
create index contributions_kind_status_paid on public.contributions(kind,status,paid_on);
create index events_date_time on public.events(date,start_time);
do $$ begin
 if not exists(select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='events') then alter publication supabase_realtime add table public.events; end if;
end $$;
commit;
