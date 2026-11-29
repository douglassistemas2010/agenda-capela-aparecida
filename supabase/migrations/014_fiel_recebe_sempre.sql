-- 014 — Fiel recebe sempre os avisos da equipe (29/11/2026).
-- Decisão do Douglas: o Dizimista não escolhe assuntos; recebe tudo o que o
-- Administrador e o Agente de Pastoral enviarem. Só a equipe mantém
-- preferências. A autorização de push do aparelho continua sendo do sistema.
begin;
delete from public.notification_preferences p
 using public.profiles pr
 where pr.id = p.user_id and pr.role = 'dizimista';
drop policy if exists notification_preferences_own on public.notification_preferences;
create policy notification_preferences_own on public.notification_preferences for all to authenticated
 using (user_id = auth.uid() and public.has_role(array['admin','agente_pastoral']))
 with check (user_id = auth.uid() and public.has_role(array['admin','agente_pastoral']));
commit;
