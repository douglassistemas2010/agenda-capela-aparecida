-- 038 (18/12/2026, pedido do Douglas): meta do dízimo visível ao fiel, lembrete automático da
-- celebração e aceite da política de privacidade (LGPD). Não altera nem apaga dados existentes.

-- 1) Meta mensal do dízimo (só dízimo; ofertas ficam fora). Definida pela Pastoral do Dízimo ou Adm.
alter table public.community_settings
  add column if not exists tithe_goal numeric(12,2) check (tithe_goal is null or tithe_goal >= 0);

create or replace function public.set_tithe_goal(p_goal numeric)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.has_role(array['admin','agente_pastoral']) then raise exception 'Sem permissão para definir a meta.'; end if;
  if p_goal is not null and (p_goal < 0 or p_goal > 10000000) then raise exception 'Meta inválida.'; end if;
  insert into community_settings(id, tithe_goal) values (1, nullif(round(p_goal, 2), 0))
  on conflict (id) do update set tithe_goal = excluded.tithe_goal;
end $$;

-- Progresso do mês para o app: SÓ o total do dízimo e a meta (nenhum nome, nenhum valor individual).
-- Mesmo mês de caixa do fechamento (tithe_cash_month), para bater com o que a Pastoral vê.
-- Tesouraria não vê dízimo (regra de 06/12/2026), por isso só is_member (Adm, Pastoral, Dizimista).
create or replace function public.tithe_progress()
returns json language sql stable security definer set search_path = public as $$
  select case when public.is_member() then (
    select json_build_object(
      'competence', c.comp,
      'total', coalesce((select sum(k.amount) from contributions k
                          where k.kind = 'Dízimo' and k.status = 'Confirmado'
                            and k.paid_on >= (to_date(c.comp, 'YYYY-MM') - interval '3 months')
                            and public.tithe_cash_month(k.paid_on) = c.comp), 0),
      'goal', (select tithe_goal from community_settings where id = 1))
    from (select public.tithe_cash_month((now() at time zone 'America/Sao_Paulo')::date) as comp) c)
  end
$$;

-- 2) Aceite da política de privacidade (LGPD): data/hora em que a pessoa concordou.
alter table public.profiles add column if not exists privacy_accepted_at timestamptz;

create or replace function public.accept_privacy()
returns timestamptz language plpgsql security definer set search_path = public as $$
declare at timestamptz;
begin
  if auth.uid() is null then raise exception 'Entre no app para continuar.'; end if;
  update profiles set privacy_accepted_at = coalesce(privacy_accepted_at, now()) where id = auth.uid()
  returning privacy_accepted_at into at;
  return at;
end $$;

-- 3) Lembrete da celebração: na véspera, às 17h de Brasília, aviso no celular dos dizimistas.
-- Só Missa e Celebração da Palavra (nunca casamento/reserva); uma vez por data (request_id fixo).
create or replace function public.queue_celebration_reminder()
returns uuid language plpgsql security definer set search_path = public as $$
declare
  tomorrow date := (now() at time zone 'America/Sao_Paulo')::date + 1;
  dias text[] := array['domingo','segunda-feira','terça-feira','quarta-feira','quinta-feira','sexta-feira','sábado'];
  e record; owner_id uuid; rid uuid; hora text; quando text; result uuid;
begin
  if not exists(select 1 from notification_controls where category = 'celebracao' and enabled) then return null; end if;
  select * into e from events
   where date = tomorrow and status <> 'Cancelado' and type in ('Missa','Culto da Palavra','Celebração')
   order by start_time limit 1;
  if not found then return null; end if;
  rid := md5('lembrete-celebracao-' || tomorrow::text)::uuid;
  if exists(select 1 from notification_campaigns where request_id = rid) then return null; end if;
  select id into owner_id from profiles where role = 'admin' and approved order by created_at limit 1;
  if owner_id is null then return null; end if;
  hora := replace(to_char(tomorrow + e.start_time, 'HH24"h"MI'), 'h00', 'h');
  quando := dias[extract(dow from tomorrow)::int + 1];
  insert into notification_campaigns(request_id, category, title, body, audience, scheduled_at, created_by, creator_name)
  values (rid, 'celebracao',
    left('Amanhã tem ' || coalesce(nullif(btrim(e.title), ''), case e.type when 'Culto da Palavra' then 'Celebração da Palavra' else e.type end) || ' na capela', 80),
    upper(left(quando, 1)) || substr(quando, 2) || ', às ' || hora || ', na Capela Nossa Senhora Aparecida. Esperamos você!',
    'dizimista', now(), owner_id, 'Lembrete automático')
  returning id into result;
  return result;
end $$;

-- Permissões: nada para visitante sem login; funções internas só para o agendador.
revoke all on function public.set_tithe_goal(numeric) from public, anon;
revoke all on function public.tithe_progress() from public, anon;
revoke all on function public.accept_privacy() from public, anon;
revoke all on function public.queue_celebration_reminder() from public, anon, authenticated;
grant execute on function public.set_tithe_goal(numeric) to authenticated;
grant execute on function public.tithe_progress() to authenticated;
grant execute on function public.accept_privacy() to authenticated;

-- Agendamento diário às 20:00 UTC = 17h em Brasília (sem horário de verão).
-- Só onde o pg_cron existe (no Supabase sim; no banco local dos testes não).
do $agenda$
begin
  if exists (select 1 from pg_namespace where nspname = 'cron') then
    execute $c$select cron.unschedule('capela-lembrete-celebracao') where exists (select 1 from cron.job where jobname = 'capela-lembrete-celebracao')$c$;
    execute $c$select cron.schedule('capela-lembrete-celebracao', '0 20 * * *', 'select public.queue_celebration_reminder();')$c$;
  end if;
end $agenda$;
