-- 041 (19/12/2026): proteção da senha de 4 números.
-- 1) Guarda as tentativas erradas de entrada (inclusive em número que não existe) e avisa a equipe
--    quando passam do normal. Nunca guarda a senha digitada. Apaga sozinho depois de 7 dias.
-- 2) my_profile_view(): os dados do próprio fiel com o CPF escondido.
-- Só acrescenta: nenhum cadastro, lançamento ou senha é alterado.
-- my_profile() continua igual porque a Produção atual ainda usa; esconder nela também só depois
-- que a Produção receber o app novo.

create table public.fiel_login_errors(
  id bigint generated always as identity primary key,
  code text not null,
  at timestamptz not null default now()
);
create index fiel_login_errors_at on public.fiel_login_errors(at);
alter table public.fiel_login_errors enable row level security;
revoke all on public.fiel_login_errors from public, anon, authenticated;

create function capela_private.note_login_error(p_code text) returns void
language plpgsql security definer set search_path = public as $$
begin
  insert into fiel_login_errors(code) values (left(upper(trim(coalesce(p_code, ''))), 20));
  delete from fiel_login_errors where at < now() - interval '7 days';
end $$;
revoke all on function capela_private.note_login_error(text) from public, anon, authenticated, service_role;

-- Igual à 032; muda só o registro do erro (perform note_login_error).
create or replace function public.fiel_pin_login(p_code text, p_pin text) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare t parishioners%rowtype; a fiel_access%rowtype;
begin
 select * into t from parishioners where upper(trim(external_code)) = upper(trim(coalesce(p_code, ''))) and active is not false for update;
 if not found then
   perform capela_private.note_login_error(p_code);
   return json_build_object('status', 'nao_confere');
 end if;
 if t.linked_user_id is not null and not exists(select 1 from profiles where id = t.linked_user_id and role = 'dizimista' and approved) then return json_build_object('status', 'negado'); end if;
 select * into a from fiel_access where parishioner_id = t.id for update;
 if not found or a.pin_hash is null then return json_build_object('status', 'sem_pin'); end if;
 if a.locked_until > now() then
   perform capela_private.note_login_error(p_code);
   return json_build_object('status', 'bloqueado', 'until', a.locked_until);
 end if;
 if coalesce(p_pin, '') !~ '^\d{4}$' or crypt(p_pin, a.pin_hash) <> a.pin_hash then
   perform capela_private.note_login_error(p_code);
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

-- Aviso no Painel (Administrador e Pastoral): nulo quando está tudo normal.
-- Limites altos de propósito: gente se confundindo com a própria senha não vira alarme.
-- p_since: quando a equipe tocou em "Entendi"; conta só o que veio depois.
create function public.login_alert(p_since timestamptz default null) returns json
language plpgsql stable security definer set search_path = public as $$
declare n int; c int;
begin
  if not public.has_role(array['admin', 'agente_pastoral']) then return null; end if;
  select count(*), count(distinct code) into n, c from fiel_login_errors
   where at > greatest(now() - interval '24 hours', coalesce(p_since, '-infinity'::timestamptz));
  if n < 30 and c < 10 then return null; end if;
  return json_build_object('errors', n, 'codes', c);
end $$;
revoke all on function public.login_alert(timestamptz) from public, anon;
grant execute on function public.login_alert(timestamptz) to authenticated;

-- CPF escondido: se alguém descobrir a senha de 4 números, não leva o CPF da pessoa.
create function public.my_profile_view() returns json
language plpgsql stable security definer set search_path = public as $$
declare d jsonb; c text;
begin
  d := public.my_profile()::jsonb;
  if d is null then return null; end if;
  c := regexp_replace(coalesce(d->>'cpf', ''), '\D', '', 'g');
  return (d || jsonb_build_object('cpf', case when length(c) = 11
    then '•••.' || substr(c, 4, 3) || '.' || substr(c, 7, 3) || '-••' end))::json;
end $$;
revoke all on function public.my_profile_view() from public, anon;
grant execute on function public.my_profile_view() to authenticated;
