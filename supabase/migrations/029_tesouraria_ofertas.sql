-- 029 — Perfil "Tesouraria de ofertas" e caixa das ofertas (pedido do Douglas, 06/12/2026).
-- Caixa mensal: ENTRADAS = ofertas e contribuições (coletas das celebrações, Pix de ofertas)
-- que já ficam em contributions; SAÍDAS = despesas pagas com o dinheiro das ofertas (cash_expenses).
-- Quem vê: Tesouraria e Administrador. A Agente de Pastoral e o Dizimista NÃO veem as despesas.
-- A Tesouraria não vê dízimos nem o cadastro dos dizimistas.
begin;

alter table public.profiles drop constraint if exists profiles_role_check;
alter table public.profiles add constraint profiles_role_check
  check (role in ('admin', 'agente_pastoral', 'dizimista', 'tesouraria'));

create table if not exists public.cash_expenses (
  id uuid primary key default gen_random_uuid(),
  spent_on date not null check (spent_on between date '2020-01-01' and current_date + 1),
  amount numeric(12,2) not null check (amount > 0 and amount < 1000000),
  category text not null check (length(trim(category)) between 2 and 40),
  description text not null check (length(trim(description)) between 2 and 160),
  method text not null default 'Dinheiro' check (method in ('Dinheiro', 'Pix')),
  created_by uuid not null default auth.uid() references auth.users(id),
  created_at timestamptz not null default now()
);
create index if not exists cash_expenses_spent_on on public.cash_expenses(spent_on);
alter table public.cash_expenses enable row level security;
drop policy if exists cash_expenses_all on public.cash_expenses;
create policy cash_expenses_all on public.cash_expenses for all to authenticated
  using (public.has_role(array['admin', 'tesouraria']))
  with check (public.has_role(array['admin', 'tesouraria']) and created_by = auth.uid());
revoke all on public.cash_expenses from anon;
grant select, insert, update, delete on public.cash_expenses to authenticated;

-- Tesouraria: lê só ofertas e contribuições (nunca dízimo), lança a coleta da celebração
-- (oferta sem nome, já confirmada) e exclui só o que ela mesma lançou.
drop policy if exists contributions_read_tesouraria on public.contributions;
create policy contributions_read_tesouraria on public.contributions for select to authenticated
  using (public.has_role(array['tesouraria']) and kind <> 'Dízimo');
drop policy if exists contributions_insert_tesouraria on public.contributions;
create policy contributions_insert_tesouraria on public.contributions for insert to authenticated
  with check (public.has_role(array['tesouraria']) and user_id = auth.uid() and kind = 'Oferta'
    and parishioner_id is null and proof_path is null and status = 'Confirmado'
    and method in ('Dinheiro', 'Pix') and confirmed_by = auth.uid());
drop policy if exists contributions_delete_tesouraria on public.contributions;
create policy contributions_delete_tesouraria on public.contributions for delete to authenticated
  using (public.has_role(array['tesouraria']) and user_id = auth.uid() and kind = 'Oferta'
    and parishioner_id is null and proof_path is null);

do $$
begin
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and tablename = 'cash_expenses') then
    alter publication supabase_realtime add table public.cash_expenses;
  end if;
end $$;

commit;
