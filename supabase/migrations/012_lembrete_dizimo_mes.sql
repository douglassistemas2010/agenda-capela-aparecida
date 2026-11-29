-- 012 — Lembrete do dízimo do mês (29/11/2026).
-- * my_tithe_status(): o fiel logado vê se o dízimo do mês vigente está
--   'pago' (confirmado), 'conferencia' (lançado) ou 'aberto'. Conta os
--   pagamentos dele e os lançados pela equipe no cadastro vinculado.
-- * Público 'dizimo_pendente': lembrete push só para Dizimistas aprovados sem
--   dízimo lançado no mês. A lista é calculada no servidor (service_role).
begin;

create function public.current_competence() returns text
language sql stable set search_path=public as $$
 select to_char(now() at time zone 'America/Sao_Paulo','YYYY-MM')
$$;

create function public.tithe_status_for(p_user uuid) returns text
language sql stable security definer set search_path=public as $$
 select case
  when exists(select 1 from contributions c where c.kind='Dízimo' and c.competence=current_competence()
     and c.status='Confirmado'
     and (c.user_id=p_user or c.parishioner_id in (select id from parishioners where linked_user_id=p_user))) then 'pago'
  when exists(select 1 from contributions c where c.kind='Dízimo' and c.competence=current_competence()
     and (c.user_id=p_user or c.parishioner_id in (select id from parishioners where linked_user_id=p_user))) then 'conferencia'
  else 'aberto' end
$$;
revoke all on function public.tithe_status_for(uuid) from public, anon, authenticated;

create function public.my_tithe_status() returns text
language sql stable security definer set search_path=public as $$
 select case when public.is_member() then public.tithe_status_for(auth.uid()) end
$$;
revoke all on function public.my_tithe_status() from public, anon;
grant execute on function public.my_tithe_status() to authenticated;

create function public.tithe_pending_users() returns setof uuid
language sql stable security definer set search_path=public as $$
 select p.id from profiles p
 where p.approved and p.role='dizimista' and public.tithe_status_for(p.id)='aberto'
$$;
revoke all on function public.tithe_pending_users() from public, anon, authenticated;
grant execute on function public.tithe_pending_users() to service_role;

alter table public.notification_campaigns drop constraint notification_campaigns_audience_check;
alter table public.notification_campaigns add constraint notification_campaigns_audience_check
 check(audience in ('todos','pessoa','admin','agente_pastoral','dizimista','dizimo_pendente'));

commit;
