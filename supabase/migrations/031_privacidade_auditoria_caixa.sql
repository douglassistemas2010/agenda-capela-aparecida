-- Despesas continuam invisíveis para a Pastoral também no histórico geral.
begin;
drop policy if exists audit_log_read on public.audit_log;
create policy audit_log_read on public.audit_log for select to authenticated using (
  public.has_role(array['admin'])
  or (entity <> 'despesa' and public.has_role(array['agente_pastoral']))
);
commit;
