-- 011 — Comprovante recebido pelo WhatsApp (29/11/2026).
-- A equipe lança o pagamento no cadastro do dizimista e anexa o comprovante
-- (fica na pasta de quem lançou). O fiel vinculado ao cadastro pode abrir
-- o comprovante dos SEUS pagamentos; nunca o de outra pessoa.
begin;
create policy receipts_read_linked on storage.objects for select to authenticated
 using (bucket_id = 'receipts' and exists (
   select 1 from public.contributions c
   where c.proof_path = name
     and c.parishioner_id in (select public.my_parishioner_ids())));
commit;
