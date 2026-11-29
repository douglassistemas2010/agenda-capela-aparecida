-- 015 — Agenda volta a ser do Administrador E do Agente de Pastoral (29/11/2026).
-- Pedido do Douglas: calendário em modo mês para "adm e agente", com criação de
-- evento ao clicar no dia. Substitui a restrição da 013. Fiel continua sem acesso
-- (vê só celebrações pela função community_celebrations).
begin;
drop policy if exists events_read on public.events;
drop policy if exists events_insert on public.events;
drop policy if exists events_update on public.events;
create policy events_read on public.events for select to authenticated using (public.has_role(array['admin','agente_pastoral']));
create policy events_insert on public.events for insert to authenticated with check (public.has_role(array['admin','agente_pastoral']));
create policy events_update on public.events for update to authenticated
  using (public.has_role(array['admin','agente_pastoral'])) with check (public.has_role(array['admin','agente_pastoral']));
commit;
