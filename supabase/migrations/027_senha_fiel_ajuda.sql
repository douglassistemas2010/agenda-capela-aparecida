-- 027 — Senha do fiel sem depender da equipe (pedido do Douglas, 06/12/2026).
-- 1) Esqueci a senha: envelope + data de nascimento -> cria senha nova na hora (mesma
--    conferência do 1º acesso, com o limite de 5 tentativas erradas por dia).
-- 2) Alterar a senha em "Meu perfil" (fiel já dentro do app).
-- 3) WhatsApp da capela visível na tela de entrada (antes do login), para pedir ajuda.
begin;

-- Esqueci a senha (só pela Edge Function fiel-acesso, service_role).
-- Retorna json {status: ok|nao_confere|bloqueado|sem_nascimento|pin_invalido, id, name, code, user_id}
create or replace function public.fiel_reset_self(p_code text, p_birthday date, p_pin text) returns json
language plpgsql security definer set search_path=public, extensions as $$
declare c text := upper(trim(coalesce(p_code, ''))); t parishioners%rowtype; fails int;
begin
  if coalesce(p_pin, '') !~ '^\d{4}$' then return json_build_object('status', 'pin_invalido'); end if;
  if c = '' then return json_build_object('status', 'nao_confere'); end if;
  select count(*) into fails from fiel_attempts where code = c and at > now() - interval '1 day';
  if fails >= 5 then return json_build_object('status', 'bloqueado'); end if;
  select * into t from parishioners where upper(trim(external_code)) = c and active is not false limit 1;
  if not found then
    insert into fiel_attempts(code) values (c);
    return json_build_object('status', 'nao_confere');
  end if;
  if t.birthday is null then return json_build_object('status', 'sem_nascimento'); end if;
  if p_birthday is null or t.birthday <> p_birthday then
    insert into fiel_attempts(code) values (c);
    return json_build_object('status', 'nao_confere');
  end if;
  insert into fiel_access(parishioner_id, pin_hash, fails, locked_until, updated_at)
  values (t.id, crypt(p_pin, gen_salt('bf', 8)), 0, null, now())
  on conflict (parishioner_id) do update
    set pin_hash = excluded.pin_hash, fails = 0, locked_until = null, updated_at = now();
  return json_build_object('status', 'ok', 'id', t.id, 'name', t.name, 'code', t.external_code,
    'user_id', t.linked_user_id);
end $$;
revoke all on function public.fiel_reset_self(text, date, text) from public, anon, authenticated;
grant execute on function public.fiel_reset_self(text, date, text) to service_role;

-- Alterar a senha dentro do app (fiel logado). Vale para todos que usam o mesmo envelope.
create or replace function public.my_pin_change(p_pin text) returns json
language plpgsql security definer set search_path=public, extensions as $$
declare pid uuid;
begin
  if coalesce(p_pin, '') !~ '^\d{4}$' then return json_build_object('status', 'pin_invalido'); end if;
  select id into pid from parishioners where linked_user_id = auth.uid() and active is not false limit 1;
  if pid is null then return json_build_object('status', 'sem_cadastro'); end if;
  insert into fiel_access(parishioner_id, pin_hash, fails, locked_until, updated_at)
  values (pid, crypt(p_pin, gen_salt('bf', 8)), 0, null, now())
  on conflict (parishioner_id) do update
    set pin_hash = excluded.pin_hash, fails = 0, locked_until = null, updated_at = now();
  insert into audit_log(user_id, user_name, entity, row_id, person_id, action, summary)
  values (auth.uid(), coalesce((select name from profiles where id = auth.uid()), 'Dizimista') || ' (dizimista, pelo app)',
    'cadastro', pid, pid, 'editou', 'senha do app');
  return json_build_object('status', 'ok');
end $$;
revoke all on function public.my_pin_change(text) from public, anon;
grant execute on function public.my_pin_change(text) to authenticated;

-- Número do WhatsApp da capela para a tela de entrada (só o número, nada mais).
create or replace function public.capela_whatsapp() returns text
language sql stable security definer set search_path=public as $$
  select whatsapp from community_settings limit 1
$$;
revoke all on function public.capela_whatsapp() from public;
grant execute on function public.capela_whatsapp() to anon, authenticated;

commit;
