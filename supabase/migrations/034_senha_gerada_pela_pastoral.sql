-- 034 (12/12/2026, decisão do Douglas):
-- O acesso do dizimista nasce com uma senha de 4 números sorteada pelo app, gerada pela
-- Pastoral ou pelo Administrador e entregue à pessoa. Ela entra com o número do carnê e
-- essa senha e, na hora, cria a própria (4 números). Número + nascimento não abre mais acesso.
-- Quem dá acesso: Administrador -> equipe (Pastoral e demais perfis); Pastoral/Adm -> dizimista.
-- PUBLICAR ANTES a Edge Function fiel-acesso desta versão.
begin;

-- Sorteia 4 números, sem repetidos (1111) nem sequências fáceis (1234, 4321...).
create function public.fiel_random_pin() returns text
language plpgsql volatile set search_path = public, extensions as $$
declare b bytea; pin text;
begin
  loop
    b := gen_random_bytes(3);
    pin := lpad(((get_byte(b, 0) * 65536 + get_byte(b, 1) * 256 + get_byte(b, 2)) % 10000)::text, 4, '0');
    exit when pin !~ '^(\d)\1{3}$' and position(pin in '01234567890') = 0 and position(pin in '09876543210') = 0;
  end loop;
  return pin;
end $$;
revoke all on function public.fiel_random_pin() from public, anon, authenticated;

-- Uma pessoa: igual à 032, agora com 30 dias (dá tempo de entregar o cartão em mãos).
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
  delete from fiel_attempts where code = upper(trim(t.external_code));
  if t.linked_user_id is not null then delete from auth.sessions where user_id = t.linked_user_id; end if;
  insert into audit_log(user_id, user_name, entity, row_id, person_id, action, summary)
  values (auth.uid(), (select name from profiles where id = auth.uid()), 'cadastro', t.id, t.id,
          'gerou senha provisória', 'Senha de acesso ao app (vale 30 dias, troca na entrada); sessões anteriores encerradas');
  return json_build_object('id', t.id, 'pin', pin, 'name', t.name, 'code', t.external_code, 'until', ate);
end $$;

-- Várias pessoas: só quem ainda não tem senha. Nunca troca a de quem já usa o app
-- nem a de quem está com um cartão válido na mão. Até 40 por chamada.
create function public.fiel_temp_pins(p_ids uuid[]) returns json
language plpgsql security definer set search_path = public, auth, extensions as $$
declare r record; res json[] := '{}';
begin
  if not public.has_role(array['admin', 'agente_pastoral']) then raise exception 'Acesso negado'; end if;
  if coalesce(cardinality(p_ids), 0) > 40 then raise exception 'Gere no máximo 40 senhas por vez'; end if;
  for r in
    select p.id from parishioners p left join fiel_access a on a.parishioner_id = p.id
     where p.id = any(p_ids) and p.active is not false and coalesce(trim(p.external_code), '') <> ''
       and (a.pin_hash is null or a.temp_until < now())
       and (p.linked_user_id is null or exists(select 1 from profiles f where f.id = p.linked_user_id and f.role = 'dizimista'))
     order by p.name
  loop
    res := array_append(res, public.fiel_temp_pin(r.id));
  end loop;
  return array_to_json(res);
end $$;

-- Situação do acesso de todos, para a lista da equipe (sem senha nenhuma).
create function public.fiel_access_list() returns table(parishioner_id uuid, status text)
language sql stable security definer set search_path = public as $$
  select p.id,
    case
      when a.pin_hash is null then 'sem_senha'
      when a.temp_until is null then 'com_pin'
      when a.temp_until > now() then 'provisoria'
      else 'provisoria_vencida'
    end
  from parishioners p left join fiel_access a on a.parishioner_id = p.id
  where public.has_role(array['admin', 'agente_pastoral']) and p.active is not false
$$;

revoke all on function public.fiel_temp_pins(uuid[]), public.fiel_access_list() from public, anon;
grant execute on function public.fiel_temp_pins(uuid[]), public.fiel_access_list() to authenticated;

-- Fecha os caminhos antigos: ninguém cria acesso só com número + nascimento.
revoke execute on function public.claim_parishioner(text, date) from authenticated;
revoke execute on function public.fiel_check(text, date), public.fiel_set_pin(text, date, text),
  public.fiel_reset_self(text, date, text) from service_role;

commit;
