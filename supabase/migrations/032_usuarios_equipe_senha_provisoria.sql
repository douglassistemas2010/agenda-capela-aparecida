-- 032 (07/12/2026, aprovado pelo Douglas na prévia):
-- Equipe entra com usuário nome.sobrenome + senha padrão definida pelo Administrador,
-- com troca obrigatória no 1º acesso. Dizimista recebe senha provisória (4 números,
-- vale 7 dias) gerada pela equipe e enviada pelo WhatsApp; ao entrar, cria a própria.
begin;

-- ---------- Usuários da equipe ----------
alter table public.profiles add column if not exists login text;
alter table public.profiles add column if not exists must_change_password boolean not null default false;
alter table public.profiles add constraint profiles_login_format
  check (login is null or login ~ '^[a-z]+(\.[a-z]+)?[0-9]*$');
create unique index if not exists profiles_login_unique on public.profiles(lower(login)) where login is not null;

-- Login e "trocar senha" só mudam pelo Administrador (Edge Function) ou por funções do banco.
-- Função SEM security definer: current_user é quem chamou (authenticated/anon bloqueados).
create function public.protect_staff_columns() returns trigger language plpgsql as $$
begin
  if (new.login is distinct from old.login or new.must_change_password is distinct from old.must_change_password)
     and current_user in ('authenticated', 'anon') then
    raise exception 'Usuário e troca de senha só podem ser alterados pelo Administrador.';
  end if;
  return new;
end $$;
create trigger protect_staff_columns before update of login, must_change_password on public.profiles
  for each row execute function public.protect_staff_columns();

-- Senha padrão: guardada fora do alcance da API; só a Edge Function (service_role) lê.
create schema if not exists capela_private;
create table capela_private.staff_settings(
  id int primary key default 1 check (id = 1),
  default_password text,
  updated_at timestamptz,
  updated_by uuid
);
alter table capela_private.staff_settings enable row level security;
revoke all on capela_private.staff_settings from public, anon, authenticated;

create function public.staff_default_password_set(p_password text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.has_role(array['admin']) then raise exception 'Só o Administrador define a senha padrão.'; end if;
  if length(coalesce(p_password, '')) < 8 then raise exception 'A senha padrão precisa de pelo menos 8 caracteres.'; end if;
  insert into capela_private.staff_settings(id, default_password, updated_at, updated_by)
  values (1, p_password, now(), auth.uid())
  on conflict (id) do update set default_password = excluded.default_password, updated_at = now(), updated_by = auth.uid();
  insert into audit_log(user_id, user_name, entity, row_id, action, summary)
  values (auth.uid(), (select name from profiles where id = auth.uid()), 'usuarios', auth.uid(),
          'alterou a senha padrão', 'Senha padrão da equipe alterada');
end $$;
create function public.staff_default_password_defined() returns boolean
language sql stable security definer set search_path = public as $$
  select public.has_role(array['admin'])
     and exists(select 1 from capela_private.staff_settings where id = 1 and default_password is not null)
$$;
create function public.staff_default_password_get() returns text
language sql stable security definer set search_path = public as $$
  select default_password from capela_private.staff_settings where id = 1
$$;
-- Encerra as sessões de um usuário da equipe (voltar à senha padrão).
create function public.staff_revoke_sessions(p_user uuid) returns void
language sql security definer set search_path = public, auth as $$
  delete from auth.sessions where user_id = p_user
$$;
-- O próprio usuário confirma que trocou a senha (depois de auth.updateUser).
create function public.my_password_changed() returns void
language plpgsql security definer set search_path = public as $$
begin
  update profiles set must_change_password = false where id = auth.uid();
end $$;

revoke all on function public.staff_default_password_set(text), public.staff_default_password_defined(),
  public.my_password_changed() from public, anon;
grant execute on function public.staff_default_password_set(text), public.staff_default_password_defined(),
  public.my_password_changed() to authenticated;
revoke all on function public.staff_default_password_get(), public.staff_revoke_sessions(uuid) from public, anon, authenticated;
grant execute on function public.staff_default_password_get(), public.staff_revoke_sessions(uuid) to service_role;

-- ---------- Senha provisória do dizimista ----------
alter table public.fiel_access add column if not exists temp_until timestamptz;

-- Qualquer troca de PIN que não seja a provisória apaga a marca "provisória".
create function public.fiel_access_temp_clear() returns trigger language plpgsql as $$
begin
  if new.pin_hash is distinct from old.pin_hash and new.temp_until is not distinct from old.temp_until then
    new.temp_until := null;
  end if;
  return new;
end $$;
create trigger fiel_access_temp_clear before update on public.fiel_access
  for each row execute function public.fiel_access_temp_clear();

-- Equipe (Adm/Pastoral) gera a senha provisória para enviar pelo WhatsApp.
create function public.fiel_temp_pin(p_parishioner uuid) returns json
language plpgsql security definer set search_path = public, auth, extensions as $$
declare t parishioners%rowtype; b bytea; pin text; ate timestamptz := now() + interval '7 days';
begin
  if not public.has_role(array['admin', 'agente_pastoral']) then raise exception 'Acesso negado'; end if;
  select * into t from parishioners where id = p_parishioner and active is not false for update;
  if not found then raise exception 'Cadastro inexistente ou inativo'; end if;
  if coalesce(trim(t.external_code), '') = '' then raise exception 'Cadastro sem número de dizimista'; end if;
  if t.linked_user_id is not null
     and not exists(select 1 from profiles where id = t.linked_user_id and role = 'dizimista') then
    raise exception 'Cadastro ligado a uma conta da equipe';
  end if;
  b := gen_random_bytes(3);
  pin := lpad(((get_byte(b, 0) * 65536 + get_byte(b, 1) * 256 + get_byte(b, 2)) % 10000)::text, 4, '0');
  insert into fiel_access(parishioner_id, pin_hash, fails, locked_until, updated_at, temp_until)
  values (t.id, crypt(pin, gen_salt('bf', 8)), 0, null, now(), ate)
  on conflict (parishioner_id) do update
    set pin_hash = excluded.pin_hash, fails = 0, locked_until = null, updated_at = now(), temp_until = excluded.temp_until;
  delete from fiel_attempts where code = upper(trim(t.external_code));
  if t.linked_user_id is not null then delete from auth.sessions where user_id = t.linked_user_id; end if;
  insert into audit_log(user_id, user_name, entity, row_id, person_id, action, summary)
  values (auth.uid(), (select name from profiles where id = auth.uid()), 'cadastro', t.id, t.id,
          'gerou senha provisória', 'Senha provisória (vale 7 dias) para enviar pelo WhatsApp; sessões anteriores encerradas');
  return json_build_object('pin', pin, 'name', t.name, 'code', t.external_code, 'until', ate);
end $$;
revoke all on function public.fiel_temp_pin(uuid) from public, anon;
grant execute on function public.fiel_temp_pin(uuid) to authenticated;

-- Entrar com PIN: se for a provisória, pede para trocar (não abre sessão); vencida, recusa.
create or replace function public.fiel_pin_login(p_code text, p_pin text) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare t parishioners%rowtype; a fiel_access%rowtype;
begin
 select * into t from parishioners where upper(trim(external_code)) = upper(trim(coalesce(p_code, ''))) and active is not false for update;
 if not found then return json_build_object('status', 'nao_confere'); end if;
 if t.linked_user_id is not null and not exists(select 1 from profiles where id = t.linked_user_id and role = 'dizimista' and approved) then return json_build_object('status', 'negado'); end if;
 select * into a from fiel_access where parishioner_id = t.id for update;
 if not found or a.pin_hash is null then return json_build_object('status', 'sem_pin'); end if;
 if a.locked_until > now() then return json_build_object('status', 'bloqueado', 'until', a.locked_until); end if;
 if coalesce(p_pin, '') !~ '^\d{4}$' or crypt(p_pin, a.pin_hash) <> a.pin_hash then
   update fiel_access set fails = fails + 1, locked_until = case when fails + 1 >= 10 then now() + interval '24 hours' when fails + 1 >= 5 then now() + interval '15 minutes' else null end where parishioner_id = t.id;
   return json_build_object('status', 'nao_confere');
 end if;
 update fiel_access set fails = 0, locked_until = null where parishioner_id = t.id;
 if a.temp_until is not null then
   if a.temp_until < now() then return json_build_object('status', 'expirada'); end if;
   return json_build_object('status', 'trocar', 'name', t.name, 'code', t.external_code);
 end if;
 return json_build_object('status', 'ok', 'id', t.id, 'name', t.name, 'code', t.external_code, 'user_id', t.linked_user_id);
end $$;

-- Troca a senha provisória pela do próprio fiel e devolve os dados para abrir a sessão.
create function public.fiel_temp_swap(p_code text, p_temp text, p_new text) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare r json; t parishioners%rowtype;
begin
  if coalesce(p_new, '') !~ '^\d{4}$' then return json_build_object('status', 'pin_invalido'); end if;
  if p_new = p_temp then return json_build_object('status', 'mesma_senha'); end if;
  r := public.fiel_pin_login(p_code, p_temp);
  if r->>'status' <> 'trocar' then return r; end if;
  select * into t from parishioners where upper(trim(external_code)) = upper(trim(p_code)) and active is not false;
  update fiel_access set pin_hash = crypt(p_new, gen_salt('bf', 8)), fails = 0, locked_until = null, updated_at = now()
   where parishioner_id = t.id;
  return json_build_object('status', 'ok', 'id', t.id, 'name', t.name, 'code', t.external_code, 'user_id', t.linked_user_id);
end $$;
revoke all on function public.fiel_temp_swap(text, text, text) from public, anon, authenticated;
grant execute on function public.fiel_temp_swap(text, text, text) to service_role;

-- Ficha: mostra quando há senha provisória aguardando uso.
create or replace function public.fiel_access_status(p_parishioner uuid) returns text
language plpgsql stable security definer set search_path = public as $$
declare a fiel_access%rowtype; linked uuid;
begin
  if not public.has_role(array['admin', 'agente_pastoral']) then return null; end if;
  select linked_user_id into linked from parishioners where id = p_parishioner;
  select * into a from fiel_access where parishioner_id = p_parishioner;
  if found and a.locked_until is not null and a.locked_until > now() then return 'bloqueado'; end if;
  if found and a.pin_hash is not null and a.temp_until is not null then
    return case when a.temp_until > now() then 'provisoria' else 'provisoria_vencida' end;
  end if;
  if found and a.pin_hash is not null then return 'com_pin'; end if;
  if linked is not null then return 'aguardando_pin'; end if;
  return 'sem_acesso';
end $$;

commit;
