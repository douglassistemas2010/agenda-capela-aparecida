-- 037 (12/12/2026, pedido do Douglas): histórico das senhas geradas para o dizimista.
-- Na ficha, Administrador e Pastoral veem cada senha gerada, quantos dias faltam e se a pessoa já
-- entrou com ela. A senha gerada vale uma entrada só: depois a pessoa cria a própria, que nunca é
-- legível. Se ela escolher como própria um número que está no histórico, ele é apagado dali.
-- Só acrescenta: nenhuma senha, cadastro ou acesso existente muda.
begin;

create table capela_private.fiel_temp_history(
  id bigint generated always as identity primary key,
  parishioner_id uuid not null references public.parishioners(id) on delete cascade,
  pin text check (pin ~ '^\d{4}$'),
  created_at timestamptz not null default now(),
  created_by text,
  valid_until timestamptz not null,
  used_at timestamptz,
  replaced_at timestamptz
);
create index fiel_temp_history_person on capela_private.fiel_temp_history(parishioner_id, id desc);
alter table capela_private.fiel_temp_history enable row level security;
revoke all on capela_private.fiel_temp_history from public, anon, authenticated;

-- A senha provisória deixou de valer: ou a pessoa criou a própria (usada) ou a equipe cancelou.
-- E toda senha própria nova é comparada com o histórico, para nunca ficar legível.
create function public.fiel_temp_history_close() returns trigger
language plpgsql security definer set search_path = public, extensions as $$
begin
  if old.temp_until is not null and new.temp_until is null then
    update capela_private.fiel_temp_history
       set used_at = case when new.pin_hash is not null then now() end,
           replaced_at = case when new.pin_hash is null then now() end
     where parishioner_id = new.parishioner_id and used_at is null and replaced_at is null;
  end if;
  if new.pin_hash is distinct from old.pin_hash and new.pin_hash is not null and new.temp_until is null then
    update capela_private.fiel_temp_history set pin = null
     where parishioner_id = new.parishioner_id and pin is not null and crypt(pin, new.pin_hash) = new.pin_hash;
  end if;
  return null;
end $$;
revoke all on function public.fiel_temp_history_close() from public, anon, authenticated;
create trigger fiel_temp_history_close after update on public.fiel_access
  for each row execute function public.fiel_temp_history_close();

-- Igual à 034, mais o registro no histórico.
create or replace function public.fiel_temp_pin(p_parishioner uuid) returns json
language plpgsql security definer set search_path = public, auth, extensions as $$
declare t parishioners%rowtype; pin text; ate timestamptz := now() + interval '30 days';
begin
  if not public.has_role(array['admin', 'agente_pastoral']) then raise exception 'Acesso negado'; end if;
  select * into t from parishioners where id = p_parishioner and active is not false for update;
  if not found then raise exception 'Cadastro inexistente ou inativo'; end if;
  if coalesce(trim(t.external_code), '') = '' then raise exception 'Cadastro sem número de dizimista'; end if;
  if t.linked_user_id is not null
     and not exists(select 1 from profiles where id = t.linked_user_id and role = 'dizimista') then
    raise exception 'Cadastro ligado a uma conta da equipe';
  end if;
  pin := public.fiel_random_pin();
  insert into fiel_access(parishioner_id, pin_hash, fails, locked_until, updated_at, temp_until)
  values (t.id, crypt(pin, gen_salt('bf', 8)), 0, null, now(), ate)
  on conflict (parishioner_id) do update
    set pin_hash = excluded.pin_hash, fails = 0, locked_until = null, updated_at = now(), temp_until = excluded.temp_until;
  update capela_private.fiel_temp_history h set replaced_at = now()
   where h.parishioner_id = t.id and h.used_at is null and h.replaced_at is null;
  insert into capela_private.fiel_temp_history(parishioner_id, pin, created_by, valid_until)
  values (t.id, pin, (select name from profiles where id = auth.uid()), ate);
  delete from fiel_attempts where code = upper(trim(t.external_code));
  if t.linked_user_id is not null then delete from auth.sessions where user_id = t.linked_user_id; end if;
  insert into audit_log(user_id, user_name, entity, row_id, person_id, action, summary)
  values (auth.uid(), (select name from profiles where id = auth.uid()), 'cadastro', t.id, t.id,
          'gerou senha provisória', 'Senha de acesso ao app (vale 30 dias, troca na entrada); sessões anteriores encerradas');
  return json_build_object('id', t.id, 'pin', pin, 'name', t.name, 'code', t.external_code, 'until', ate);
end $$;

-- Histórico de uma pessoa (as 10 últimas), só para Administrador e Pastoral do Dízimo.
create function public.fiel_temp_history(p_parishioner uuid)
returns table(id bigint, status text, pin text, created_at timestamptz, created_by text, valid_until timestamptz, used_at timestamptz)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.has_role(array['admin', 'agente_pastoral']) then raise exception 'Acesso negado'; end if;
  return query
    select h.id,
      case when h.used_at is not null then 'usada'
           when h.replaced_at is not null then 'trocada'
           when h.valid_until <= now() then 'vencida'
           else 'valendo' end,
      h.pin, h.created_at, h.created_by, h.valid_until, h.used_at
    from capela_private.fiel_temp_history h
    where h.parishioner_id = p_parishioner order by h.id desc limit 10;
end $$;
revoke all on function public.fiel_temp_history(uuid) from public, anon;
grant execute on function public.fiel_temp_history(uuid) to authenticated;

commit;
