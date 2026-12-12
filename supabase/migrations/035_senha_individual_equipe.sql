-- 035 (12/12/2026): a equipe deixa de usar uma senha padrão igual para todos.
-- O Administrador cria o usuário e o app sorteia uma senha provisória só daquela pessoa.
-- Enquanto ela não criar a própria, o BANCO nega tudo (antes só a tela pedia a troca).
-- PUBLICAR ANTES a Edge Function equipe-usuarios desta versão.
begin;

-- Marca qual senha é a provisória, para ninguém confirmar a troca sem ter trocado.
create table capela_private.staff_temp_password(
  user_id uuid primary key references auth.users(id) on delete cascade,
  password_hash text not null,
  created_at timestamptz not null default now()
);
alter table capela_private.staff_temp_password enable row level security;
revoke all on capela_private.staff_temp_password from public, anon, authenticated;

-- Só a Edge Function (service_role) chama, logo depois de gravar a senha provisória.
create function public.staff_temp_mark(p_user uuid) returns void
language plpgsql security definer set search_path = public, auth as $$
begin
  if not exists(select 1 from profiles where id = p_user and role <> 'dizimista') then
    raise exception 'Usuário da equipe inexistente';
  end if;
  insert into capela_private.staff_temp_password(user_id, password_hash)
  select id, encrypted_password from auth.users where id = p_user
  on conflict (user_id) do update set password_hash = excluded.password_hash, created_at = now();
  update profiles set must_change_password = true where id = p_user;
  delete from auth.sessions where user_id = p_user;
end $$;
revoke all on function public.staff_temp_mark(uuid) from public, anon, authenticated;
grant execute on function public.staff_temp_mark(uuid) to service_role;

create or replace function public.my_password_changed() returns void
language plpgsql security definer set search_path = public, auth as $$
begin
  if exists(select 1 from capela_private.staff_temp_password t join auth.users u on u.id = t.user_id
             where t.user_id = auth.uid() and t.password_hash = u.encrypted_password) then
    raise exception 'Crie a sua senha antes de continuar.';
  end if;
  delete from capela_private.staff_temp_password where user_id = auth.uid();
  update profiles set must_change_password = false where id = auth.uid();
end $$;

-- Igual à 030, mais: quem ainda está com senha provisória não tem cargo nenhum.
create or replace function public.has_role(roles text[]) returns boolean
language sql stable security definer set search_path = public as $$
 select public.capela_session_valid() and exists(select 1 from profiles where id=auth.uid() and approved and not must_change_password and
 (role=any(roles) or (role='agente_pastoral' and roles && array['pastoral_dizimo','conselho_administrativo'])))
$$;

-- Senha padrão igual para todos: nunca chegou a ser definida e sai de vez.
drop function public.staff_default_password_set(text);
drop function public.staff_default_password_defined();
drop function public.staff_default_password_get();
drop table capela_private.staff_settings;

commit;
