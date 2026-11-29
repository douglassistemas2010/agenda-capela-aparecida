-- 016 — Forma da devolução/oferta: Dinheiro ou Pix (29/11/2026).
-- Douglas: a maioria devolve o dízimo em dinheiro na celebração; só o Pix tem
-- comprovante. Lançamentos antigos sem comprovante viram Dinheiro; com
-- comprovante, Pix. O fiel pelo app sempre registra Pix.
begin;
alter table public.contributions add column if not exists method text not null default 'Pix'
  check (method in ('Dinheiro','Pix'));
update public.contributions set method = case when proof_path is null then 'Dinheiro' else 'Pix' end;
-- Comprovante só faz sentido no Pix.
alter table public.contributions add constraint contributions_proof_only_pix
  check (proof_path is null or method = 'Pix');
commit;
