-- 039 (18/12/2026, pedido do Douglas): cada comunicado do mural tem data de início e de fim.
-- Fora do período ele some do app do dizimista (o próprio banco filtra; não depende da tela).
-- A equipe (Adm e Pastoral) continua vendo todos, para acompanhar e ajustar o período.
-- Não apaga nada. Comunicados antigos ficam "sem data de fim" até a equipe definir.

alter table public.announcements
  add column if not exists starts_on date not null default ((now() at time zone 'America/Sao_Paulo')::date),
  add column if not exists ends_on date;

do $chk$
begin
  if not exists (select 1 from pg_constraint where conname = 'announcements_period_check') then
    alter table public.announcements add constraint announcements_period_check check (ends_on is null or ends_on >= starts_on);
  end if;
end $chk$;

-- Leitura: equipe vê tudo; dizimista só o que está no ar hoje (horário de Brasília).
drop policy if exists announcements_read on public.announcements;
create policy announcements_read on public.announcements for select to authenticated using (
  public.is_member() and (
    public.has_role(array['admin','agente_pastoral'])
    or (starts_on <= (now() at time zone 'America/Sao_Paulo')::date
        and (ends_on is null or ends_on >= (now() at time zone 'America/Sao_Paulo')::date))
  )
);

-- Ajustar o período (e corrigir o texto) depois de publicado: só Adm e Pastoral.
drop policy if exists announcements_update on public.announcements;
create policy announcements_update on public.announcements for update to authenticated
  using (public.has_role(array['admin','agente_pastoral']))
  with check (public.has_role(array['admin','agente_pastoral']));
-- Só estas colunas podem mudar (autor e data de criação ficam fixos).
revoke update, truncate on public.announcements from authenticated;
grant update (title, body, category, starts_on, ends_on) on public.announcements to authenticated;
