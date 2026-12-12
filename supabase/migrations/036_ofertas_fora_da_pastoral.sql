-- 036 — Ofertas e contribuições fora da visão da Pastoral do Dízimo (pedido do Douglas, 12/12/2026).
-- Quem vê oferta/contribuição: Tesouraria de ofertas (migração 029) e Administrador.
-- A Pastoral lê, lança e exclui SÓ dízimo. O fiel continua vendo o que é dele.
-- Nenhum lançamento é apagado ou alterado: muda só quem enxerga.
begin;

-- Leitura. "O que é meu": o que a própria pessoa enviou pelo app. Lançamento feito como equipe
-- (confirmado pela própria pessoa) só conta como visão da Pastoral, isto é, só dízimo.
drop policy if exists contributions_read on public.contributions;
create policy contributions_read on public.contributions for select to authenticated using (
  public.is_member() and (
    public.has_role(array['admin'])
    or (kind = 'Dízimo' and public.has_role(array['agente_pastoral']))
    or (user_id = auth.uid() and (not public.has_role(array['agente_pastoral']) or confirmed_by is distinct from auth.uid()))
  )
);

-- Lançamento: igual à 026, mas a Pastoral só confirma ou vincula a cadastro um dízimo.
drop policy if exists contributions_insert on public.contributions;
create policy contributions_insert on public.contributions for insert to authenticated with check (
  public.is_member() and user_id = auth.uid()
  and (parishioner_id is null or public.has_role(array['admin'])
       or (kind = 'Dízimo' and public.has_role(array['agente_pastoral'])))
  and (proof_path is null or proof_path like auth.uid()::text || '/%')
  and (
    (status = 'Pendente' and confirmed_by is null and confirmed_at is null)
    or (status = 'Confirmado' and method in ('Dinheiro', 'Pix') and confirmed_by = auth.uid()
        and (public.has_role(array['admin'])
             or (kind = 'Dízimo' and public.has_role(array['agente_pastoral']))))
  )
);

-- Exclusão: igual à 019, a Pastoral só o dízimo que ela mesma lançou.
drop policy if exists contributions_delete on public.contributions;
create policy contributions_delete on public.contributions for delete to authenticated using (
  proof_path is null and (public.has_role(array['admin'])
    or (kind = 'Dízimo' and public.has_role(array['agente_pastoral'])
        and user_id = auth.uid() and parishioner_id is not null)));

-- Comprovantes: a Pastoral abre só os de dízimo (o da própria pasta continua aberto a quem enviou).
drop policy if exists receipts_read on storage.objects;
create policy receipts_read on storage.objects for select to authenticated using (
  bucket_id = 'receipts' and public.is_member() and (
    (storage.foldername(name))[1] = auth.uid()::text
    or public.has_role(array['admin'])
    or (public.has_role(array['agente_pastoral']) and exists (
      select 1 from public.contributions c where c.proof_path = storage.objects.name and c.kind = 'Dízimo'))
  )
);

-- A trava "não apagar comprovante em uso" olha TODOS os lançamentos, mesmo os que a pessoa não enxerga.
create or replace function public.receipt_in_use(p_path text) returns boolean
language sql stable security definer set search_path=public as $$
  select exists (select 1 from contributions where proof_path = p_path)
$$;
revoke all on function public.receipt_in_use(text) from public, anon;
grant execute on function public.receipt_in_use(text) to authenticated;
drop policy if exists receipts_delete_own on storage.objects;
create policy receipts_delete_own on storage.objects for delete to authenticated using (
  bucket_id = 'receipts' and (storage.foldername(name))[1] = auth.uid()::text
  and public.is_member() and not public.receipt_in_use(name));

-- Avisos: lembrete de oferta passa a ser só do Administrador (os demais assuntos não mudam).
create or replace function public.notification_allowed(p_category text) returns boolean
language sql stable security definer set search_path=public as $$
 select case
 when p_category in ('aniversario','lembrete_dizimo') then public.has_role(array['admin','pastoral_dizimo'])
 when p_category = 'lembrete_oferta' then public.has_role(array['admin'])
 when p_category in ('recebimento_dizimo','recebimento_oferta') then public.has_role(array['admin','conselho_economico'])
 when p_category in ('promocao','comunicado','celebracao') then public.has_role(array['admin','conselho_administrativo'])
 else false end
$$;

-- Histórico de alterações: o resumo começa pelo tipo ("Oferta R$ ..."). A Pastoral não vê os de oferta.
drop policy if exists audit_log_read on public.audit_log;
create policy audit_log_read on public.audit_log for select to authenticated using (
  public.has_role(array['admin'])
  or (public.has_role(array['agente_pastoral']) and entity <> 'despesa'
      and (entity <> 'contribuicao' or summary like 'Dízimo %'))
);
commit;
