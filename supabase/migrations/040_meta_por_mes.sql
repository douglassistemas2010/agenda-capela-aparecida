-- 040 (19/12/2026, pedido do Douglas): meta do dízimo POR MÊS e divisão matriz/capela no cartão do app.
-- Só acrescenta: nenhum lançamento, fechamento ou cadastro é alterado ou apagado.
-- community_settings.tithe_goal (038) fica sem uso; não é apagada para não quebrar aparelho desatualizado.

create table public.tithe_goals(
  competence text primary key check (competence ~ '^\d{4}-(0[1-9]|1[0-2])$'),
  goal numeric(12,2) not null check (goal > 0 and goal <= 10000000),
  set_by uuid references public.profiles(id) on delete set null,
  updated_at timestamptz not null default now()
);
alter table public.tithe_goals enable row level security;
-- Leitura direta só da equipe do dízimo; o fiel recebe a meta por tithe_progress(). Gravação só pela função.
create policy tithe_goals_read on public.tithe_goals for select to authenticated
  using (public.has_role(array['admin','agente_pastoral']));
revoke all on public.tithe_goals from public, anon, authenticated;
grant select on public.tithe_goals to authenticated;

-- Se já havia uma meta única, ela vale para o mês atual.
insert into public.tithe_goals(competence, goal)
select public.tithe_cash_month((now() at time zone 'America/Sao_Paulo')::date), tithe_goal
  from public.community_settings where id = 1 and tithe_goal > 0;

-- Meta vazia ou zero = retira a meta daquele mês.
create function public.set_tithe_goal(p_goal numeric, p_competence text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.has_role(array['admin','agente_pastoral']) then raise exception 'Sem permissão para definir a meta.'; end if;
  if p_competence is null or p_competence !~ '^\d{4}-(0[1-9]|1[0-2])$' then raise exception 'Mês inválido para a meta.'; end if;
  if p_goal is not null and (p_goal < 0 or p_goal > 10000000) then raise exception 'Meta inválida.'; end if;
  if exists(select 1 from month_closings where competence = p_competence) then raise exception 'Este mês já está fechado.'; end if;
  if coalesce(round(p_goal, 2), 0) = 0 then
    delete from tithe_goals where competence = p_competence;
  else
    insert into tithe_goals(competence, goal, set_by) values (p_competence, round(p_goal, 2), auth.uid())
    on conflict (competence) do update set goal = excluded.goal, set_by = excluded.set_by, updated_at = now();
  end if;
end $$;

-- Versão antiga (aparelho com o app desatualizado): grava a meta do mês atual.
create or replace function public.set_tithe_goal(p_goal numeric)
returns void language sql security definer set search_path = public as $$
  select public.set_tithe_goal(p_goal, public.tithe_cash_month((now() at time zone 'America/Sao_Paulo')::date));
$$;

-- Progresso do mês: total, meta do mês e a divisão com a matriz (mesma conta de close_month).
-- Continua sem nenhum nome e sem nenhum valor individual.
create or replace function public.tithe_progress()
returns json language sql stable security definer set search_path = public as $$
  select case when public.is_member() then (
    select json_build_object(
      'competence', x.comp,
      'total', x.total,
      'goal', (select g.goal from tithe_goals g where g.competence = x.comp),
      'percent', x.pct,
      'parish', round(x.total * x.pct / 100, 2),
      'chapel', x.total - round(x.total * x.pct / 100, 2))
    from (
      select c.comp,
        coalesce((select sum(k.amount) from contributions k
                   where k.kind = 'Dízimo' and k.status = 'Confirmado'
                     and k.paid_on >= (to_date(c.comp, 'YYYY-MM') - interval '3 months')
                     and public.tithe_cash_month(k.paid_on) = c.comp), 0) as total,
        coalesce((select parish_percent from community_settings where id = 1), 60) as pct
      from (select public.tithe_cash_month((now() at time zone 'America/Sao_Paulo')::date) as comp) c) x)
  end
$$;

revoke all on function public.set_tithe_goal(numeric, text) from public, anon;
revoke all on function public.set_tithe_goal(numeric) from public, anon;
revoke all on function public.tithe_progress() from public, anon;
grant execute on function public.set_tithe_goal(numeric, text) to authenticated;
grant execute on function public.set_tithe_goal(numeric) to authenticated;
grant execute on function public.tithe_progress() to authenticated;
