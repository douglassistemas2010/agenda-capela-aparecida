-- 023 — Entrada do fiel sem e-mail e sem senha (aprovado pelo Douglas em 05/12/2026).
-- 1º acesso: nº do envelope + data de nascimento -> cria PIN de 4 números.
-- Próximas vezes / outro celular: nº do envelope + PIN.
-- Esqueceu o PIN: a equipe (Adm/Pastoral) libera um novo na ficha do dizimista.
-- "Quero ser dizimista": pedido público com dados básicos; a equipe cadastra.
-- As funções fiel_* só são chamadas pela Edge Function fiel-acesso (service_role).
begin;

-- PIN e bloqueios por dizimista (sem políticas: ninguém lê pela API).
create table if not exists public.fiel_access(
  parishioner_id uuid primary key references public.parishioners(id) on delete cascade,
  pin_hash text,
  fails int not null default 0,
  locked_until timestamptz,
  updated_at timestamptz not null default now()
);
alter table public.fiel_access enable row level security;
revoke all on public.fiel_access from anon, authenticated;

-- Tentativas de envelope + nascimento (por número de envelope).
create table if not exists public.fiel_attempts(
  code text not null,
  at timestamptz not null default now()
);
create index if not exists fiel_attempts_code_at on public.fiel_attempts(code, at);
alter table public.fiel_attempts enable row level security;
revoke all on public.fiel_attempts from anon, authenticated;

-- Confere envelope + nascimento.
-- Retorna json {status: ok|tem_pin|nao_confere|bloqueado|sem_nascimento, id, name, code}
create or replace function public.fiel_check(p_code text, p_birthday date) returns json
language plpgsql security definer set search_path=public, extensions as $$
declare c text := upper(trim(coalesce(p_code, ''))); t parishioners%rowtype; fails int;
begin
  if c = '' then return json_build_object('status', 'nao_confere'); end if;
  select count(*) into fails from fiel_attempts where code = c and at > now() - interval '1 day';
  if fails >= 5 then return json_build_object('status', 'bloqueado'); end if;
  select * into t from parishioners
   where upper(trim(external_code)) = c and active is not false limit 1;
  if not found then
    insert into fiel_attempts(code) values (c);
    return json_build_object('status', 'nao_confere');
  end if;
  if t.birthday is null then return json_build_object('status', 'sem_nascimento'); end if;
  if p_birthday is null or t.birthday <> p_birthday then
    insert into fiel_attempts(code) values (c);
    return json_build_object('status', 'nao_confere');
  end if;
  if exists(select 1 from fiel_access where parishioner_id = t.id and pin_hash is not null) then
    return json_build_object('status', 'tem_pin', 'name', t.name, 'code', t.external_code);
  end if;
  return json_build_object('status', 'ok', 'id', t.id, 'name', t.name, 'code', t.external_code,
    'user_id', t.linked_user_id);
end $$;

-- Grava o PIN (só se ainda não houver um). Confere tudo de novo.
create or replace function public.fiel_set_pin(p_code text, p_birthday date, p_pin text) returns json
language plpgsql security definer set search_path=public, extensions as $$
declare r json; pid uuid;
begin
  if p_pin !~ '^\d{4}$' then return json_build_object('status', 'pin_invalido'); end if;
  r := public.fiel_check(p_code, p_birthday);
  if r->>'status' <> 'ok' then return r; end if;
  pid := (r->>'id')::uuid;
  insert into fiel_access(parishioner_id, pin_hash, fails, locked_until, updated_at)
  values (pid, crypt(p_pin, gen_salt('bf', 8)), 0, null, now())
  on conflict (parishioner_id) do update
    set pin_hash = excluded.pin_hash, fails = 0, locked_until = null, updated_at = now()
    where fiel_access.pin_hash is null;
  return r;
end $$;

-- Entrada com envelope + PIN. 5 erros = 15 min; 10 erros = 24 h (até acertar).
-- Retorna json {status: ok|nao_confere|bloqueado|sem_pin, id, name, code, user_id}
create or replace function public.fiel_pin_login(p_code text, p_pin text) returns json
language plpgsql security definer set search_path=public, extensions as $$
declare c text := upper(trim(coalesce(p_code, ''))); t parishioners%rowtype; a fiel_access%rowtype;
begin
  select * into t from parishioners where upper(trim(external_code)) = c and active is not false limit 1;
  if not found then return json_build_object('status', 'nao_confere'); end if;
  select * into a from fiel_access where parishioner_id = t.id;
  if not found or a.pin_hash is null then return json_build_object('status', 'sem_pin'); end if;
  if a.locked_until is not null and a.locked_until > now() then
    return json_build_object('status', 'bloqueado', 'until', a.locked_until);
  end if;
  if coalesce(p_pin, '') !~ '^\d{4}$' or crypt(p_pin, a.pin_hash) <> a.pin_hash then
    update fiel_access set fails = fails + 1,
      locked_until = case when fails + 1 >= 10 then now() + interval '24 hours'
                          when fails + 1 >= 5 then now() + interval '15 minutes'
                          else null end
     where parishioner_id = t.id;
    return json_build_object('status', 'nao_confere');
  end if;
  update fiel_access set fails = 0, locked_until = null where parishioner_id = t.id;
  return json_build_object('status', 'ok', 'id', t.id, 'name', t.name, 'code', t.external_code,
    'user_id', t.linked_user_id);
end $$;

-- Liga a conta criada pela Edge Function ao cadastro e aprova como dizimista.
create or replace function public.fiel_link_user(p_parishioner uuid, p_user uuid) returns void
language plpgsql security definer set search_path=public as $$
declare t parishioners%rowtype;
begin
  select * into t from parishioners where id = p_parishioner;
  if not found then raise exception 'cadastro inexistente'; end if;
  if t.linked_user_id is not null and t.linked_user_id <> p_user then
    raise exception 'cadastro já ligado a outra conta';
  end if;
  perform set_config('capela.self_claim', '1', true);
  update parishioners set linked_user_id = p_user where id = p_parishioner;
  perform set_config('capela.self_claim', '', true);
  insert into profiles(id, name, role, approved) values (p_user, t.name, 'dizimista', true)
  on conflict (id) do update set name = t.name, role = 'dizimista', approved = true
   where profiles.role = 'dizimista';
end $$;

revoke all on function public.fiel_check(text, date) from public, anon, authenticated;
revoke all on function public.fiel_set_pin(text, date, text) from public, anon, authenticated;
revoke all on function public.fiel_pin_login(text, text) from public, anon, authenticated;
revoke all on function public.fiel_link_user(uuid, uuid) from public, anon, authenticated;
grant execute on function public.fiel_check(text, date) to service_role;
grant execute on function public.fiel_set_pin(text, date, text) to service_role;
grant execute on function public.fiel_pin_login(text, text) to service_role;
grant execute on function public.fiel_link_user(uuid, uuid) to service_role;

-- Equipe: situação do acesso no app (ficha do dizimista).
-- Retorna: sem_acesso | com_pin | aguardando_pin | bloqueado
create or replace function public.fiel_access_status(p_parishioner uuid) returns text
language plpgsql stable security definer set search_path=public as $$
declare a fiel_access%rowtype; linked uuid;
begin
  if not public.has_role(array['admin','agente_pastoral']) then return null; end if;
  select linked_user_id into linked from parishioners where id = p_parishioner;
  select * into a from fiel_access where parishioner_id = p_parishioner;
  if found and a.locked_until is not null and a.locked_until > now() then return 'bloqueado'; end if;
  if found and a.pin_hash is not null then return 'com_pin'; end if;
  if linked is not null then return 'aguardando_pin'; end if;
  return 'sem_acesso';
end $$;
revoke all on function public.fiel_access_status(uuid) from public, anon;
grant execute on function public.fiel_access_status(uuid) to authenticated;

-- Equipe: "Liberar novo PIN" (esqueceu o PIN ou perdeu o celular).
-- Apaga o PIN, zera bloqueios e encerra as sessões abertas desse dizimista.
create or replace function public.fiel_reset_pin(p_parishioner uuid) returns void
language plpgsql security definer set search_path=public, auth as $$
declare linked uuid;
begin
  if not public.has_role(array['admin','agente_pastoral']) then
    raise exception 'Somente Administrador ou Agente de Pastoral';
  end if;
  update fiel_access set pin_hash = null, fails = 0, locked_until = null, updated_at = now()
   where parishioner_id = p_parishioner;
  delete from fiel_attempts where code = (select upper(trim(external_code)) from parishioners where id = p_parishioner);
  select linked_user_id into linked from parishioners where id = p_parishioner;
  if linked is not null then
    begin
      delete from auth.sessions where user_id = linked;
    exception when others then null; -- sem permissão no esquema auth: o PIN já foi liberado
    end;
  end if;
end $$;
revoke all on function public.fiel_reset_pin(uuid) from public, anon;
grant execute on function public.fiel_reset_pin(uuid) to authenticated;

-- "Quero ser dizimista": pedido público com dados básicos.
create table if not exists public.membership_requests(
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(trim(name)) between 3 and 120),
  phone text not null check (length(regexp_replace(phone, '\D', '', 'g')) between 10 and 13),
  address text check (address is null or length(address) <= 200),
  city text check (city is null or length(city) <= 80),
  birthday date check (birthday is null or birthday between date '1900-01-01' and current_date),
  notes text check (notes is null or length(notes) <= 300),
  status text not null default 'novo' check (status in ('novo', 'cadastrado', 'descartado')),
  parishioner_id uuid references public.parishioners(id) on delete set null,
  handled_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  handled_at timestamptz
);
alter table public.membership_requests enable row level security;
drop policy if exists membership_requests_insert on public.membership_requests;
create policy membership_requests_insert on public.membership_requests for insert to anon, authenticated
  with check (status = 'novo' and parishioner_id is null and handled_by is null and handled_at is null);
drop policy if exists membership_requests_read on public.membership_requests;
create policy membership_requests_read on public.membership_requests for select to authenticated
  using (public.has_role(array['admin','agente_pastoral']));
drop policy if exists membership_requests_update on public.membership_requests;
create policy membership_requests_update on public.membership_requests for update to authenticated
  using (public.has_role(array['admin','agente_pastoral']))
  with check (public.has_role(array['admin','agente_pastoral']));
grant insert on public.membership_requests to anon, authenticated;
grant select, update on public.membership_requests to authenticated;

commit;
