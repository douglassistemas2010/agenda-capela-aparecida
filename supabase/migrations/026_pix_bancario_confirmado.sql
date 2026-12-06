-- 026 — Pix bancário conferido pela equipe entra confirmado (pedido do Douglas, 06/12/2026).
-- A Pastoral confere o Pix no extrato do banco da capela e lança na linha do dizimista
-- marcando "Pix bancário"; sem marcar é "Balcão dízimo" (dinheiro entregue pessoalmente).
-- Antes: só Dinheiro da equipe entrava Confirmado; Pix ficava Pendente até o Administrador.
-- O fiel continua sem poder confirmar nada (só Pendente).
begin;
drop policy if exists contributions_insert on public.contributions;
create policy contributions_insert on public.contributions for insert to authenticated with check (
  public.is_member() and user_id = auth.uid()
  and (parishioner_id is null or public.has_role(array['admin','agente_pastoral']))
  and (proof_path is null or proof_path like auth.uid()::text || '/%')
  and (
    (status = 'Pendente' and confirmed_by is null and confirmed_at is null)
    or (status = 'Confirmado' and method in ('Dinheiro', 'Pix')
        and public.has_role(array['admin','agente_pastoral']) and confirmed_by = auth.uid())
  )
);
commit;
