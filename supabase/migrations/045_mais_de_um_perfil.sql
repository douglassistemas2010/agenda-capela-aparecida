-- 045 — Mais de um perfil por pessoa da equipe (pedido do Douglas, 20/12/2026).
-- profiles.role continua sendo o perfil principal; extra_roles guarda os outros. Todas as regras
-- passam por has_role, então os acessos se somam. Combinação possível hoje: Pastoral do Dízimo +
-- Tesouraria de ofertas. Administrador já tem tudo e dizimista nunca se mistura com a equipe.
-- Só acrescenta: o site anterior continua funcionando com esta migração aplicada.
begin;
alter table public.profiles add column if not exists extra_roles text[] not null default '{}';
alter table public.profiles drop constraint if exists profiles_extra_roles_check;
alter table public.profiles add constraint profiles_extra_roles_check
 check (extra_roles = '{}' or (role = 'agente_pastoral' and extra_roles = array['tesouraria']));

create or replace function public.has_role(roles text[]) returns boolean
language sql stable security definer set search_path=public as $$
 select public.capela_session_valid() and exists(select 1 from profiles where id=auth.uid() and approved and not must_change_password and
 (role=any(roles) or extra_roles && roles or (role='agente_pastoral' and roles && array['pastoral_dizimo','conselho_administrativo'])))
$$;

-- Versão de um perfil só (site anterior): trocar o perfil zera os extras; ativar/desativar os mantém.
create or replace function public.manage_member(member_id uuid, new_role text, new_approved boolean) returns void
language plpgsql security definer set search_path=public as $$ begin
 if not public.has_role(array['admin']) then raise exception 'Acesso negado';end if;
 if member_id=auth.uid() then raise exception 'Seu próprio acesso é protegido';end if;
 update profiles set extra_roles=case when role=new_role then extra_roles else '{}' end,role=new_role,approved=new_approved where id=member_id;
end $$;

-- Define todos os perfis de uma pessoa da equipe e registra quem mudou.
create or replace function public.set_member_access(p_member uuid, p_roles text[], p_approved boolean) returns void
language plpgsql security definer set search_path=public as $$
declare t profiles%rowtype; main text; extra text[]; what text;
begin
 if not public.has_role(array['admin']) then raise exception 'Acesso negado'; end if;
 if p_member = auth.uid() then raise exception 'Seu próprio acesso é protegido'; end if;
 if p_approved is null or coalesce(cardinality(p_roles), 0) = 0 or array_position(p_roles, null) is not null
    or not p_roles <@ array['admin','agente_pastoral','tesouraria'] then raise exception 'Perfil inválido'; end if;
 if 'admin' = any(p_roles) and not p_roles <@ array['admin'] then raise exception 'O Administrador já tem todos os acessos'; end if;
 select * into t from profiles where id = p_member for update;
 if not found or t.role = 'dizimista' then raise exception 'Esta conta não é da equipe'; end if;
 main := case when 'admin' = any(p_roles) then 'admin' when 'agente_pastoral' = any(p_roles) then 'agente_pastoral' else 'tesouraria' end;
 extra := case when main = 'agente_pastoral' and 'tesouraria' = any(p_roles) then array['tesouraria'] else '{}'::text[] end;
 if t.role = main and t.extra_roles = extra and t.approved = p_approved then return; end if;
 update profiles set role = main, extra_roles = extra, approved = p_approved where id = p_member;
 what := case main when 'admin' then 'Administrador' when 'agente_pastoral' then 'Pastoral do Dízimo' else 'Tesouraria de ofertas' end
   || case when extra <> '{}' then ' + Tesouraria de ofertas' else '' end;
 insert into audit_log(user_id, user_name, entity, row_id, action, summary)
 values (auth.uid(), coalesce((select name from profiles where id = auth.uid()), 'Administrador'), 'usuarios', p_member,
  case when t.approved and not p_approved then 'desativou acesso' when p_approved and not t.approved then 'reativou acesso' else 'alterou perfis' end,
  coalesce(nullif(t.name, ''), t.login, 'Usuário') || ' · ' || what);
end $$;
revoke all on function public.set_member_access(uuid, text[], boolean) from public, anon;
grant execute on function public.set_member_access(uuid, text[], boolean) to authenticated;
commit;
