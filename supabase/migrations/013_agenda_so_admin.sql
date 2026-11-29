-- 013 — Agenda/calendário exclusivo do Administrador (29/11/2026).
-- Decisão do Douglas: o que o Administrador tem a mais que o Agente de Pastoral
-- é cadastro de usuários, acessos e a agenda (reservas). A Pastoral gerencia
-- dizimistas, financeiro e comunicação. O fiel continua vendo só as celebrações
-- pela função community_celebrations (security definer, sem dados internos).
begin;
drop policy if exists events_read on public.events;
drop policy if exists events_insert on public.events;
drop policy if exists events_update on public.events;
create policy events_read on public.events for select to authenticated using (public.has_role(array['admin']));
create policy events_insert on public.events for insert to authenticated with check (public.has_role(array['admin']));
create policy events_update on public.events for update to authenticated
  using (public.has_role(array['admin'])) with check (public.has_role(array['admin']));
commit;
