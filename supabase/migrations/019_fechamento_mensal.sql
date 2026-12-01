-- 019 — Fechamento mensal do dízimo (30/11/2026).
-- Só Dízimo confirmado. Conta pelo dia do recebimento (paid_on). Divisão 60% matriz /
-- 40% capela (community_settings.parish_percent). Lançamento de mês já fechado entra
-- no próximo mês aberto. Lançamento fechado não muda nem é excluído.
begin;
alter table public.community_settings add column if not exists parish_percent numeric(5,2) not null default 60
  check (parish_percent between 0 and 100);

create table public.month_closings(
  id uuid primary key default gen_random_uuid(),
  competence text not null unique check (competence ~ '^\d{4}-(0[1-9]|1[0-2])$'),
  total numeric(12,2) not null default 0,
  cash numeric(12,2) not null default 0,
  pix numeric(12,2) not null default 0,
  givers int not null default 0,
  parish_percent numeric(5,2) not null,
  parish_amount numeric(12,2) not null default 0,
  chapel_amount numeric(12,2) not null default 0,
  closed_by uuid not null references public.profiles(id),
  closer_name text not null,
  closed_at timestamptz not null default now()
);
create table public.month_closing_items(
  contribution_id uuid primary key references public.contributions(id) on delete restrict,
  closing_id uuid not null references public.month_closings(id) on delete cascade
);
create index month_closing_items_closing on public.month_closing_items(closing_id);
alter table public.month_closings enable row level security;
alter table public.month_closing_items enable row level security;
create policy month_closings_read on public.month_closings for select to authenticated
  using (public.has_role(array['admin','agente_pastoral']));
create policy month_closing_items_read on public.month_closing_items for select to authenticated
  using (public.has_role(array['admin','agente_pastoral']));
revoke all on public.month_closings, public.month_closing_items from anon, authenticated;
grant select on public.month_closings, public.month_closing_items to authenticated;

-- Mês em que o recebimento entra: o do recebimento ou o próximo ainda aberto.
create function public.tithe_cash_month(p_day date) returns text
language plpgsql stable security definer set search_path=public as $$
declare m date := date_trunc('month', p_day)::date;
begin
 while exists(select 1 from month_closings where competence = to_char(m,'YYYY-MM')) loop
   m := (m + interval '1 month')::date;
 end loop;
 return to_char(m,'YYYY-MM');
end $$;
revoke all on function public.tithe_cash_month(date) from public, anon, authenticated;

create function public.close_month(p_competence text, p_total numeric) returns uuid
language plpgsql security definer set search_path=public as $$
declare cid uuid; pct numeric; who text; t numeric; c numeric; n int; picked uuid[];
begin
 if not has_role(array['admin','agente_pastoral']) then raise exception 'Sem permissão para fechar o mês.'; end if;
 if p_competence is null or p_competence !~ '^\d{4}-(0[1-9]|1[0-2])$'
   or p_competence > to_char(now() at time zone 'America/Sao_Paulo','YYYY-MM')
   then raise exception 'Mês inválido para fechamento.'; end if;
 lock table month_closings in share row exclusive mode;
 if exists(select 1 from month_closings where competence = p_competence) then raise exception 'Este mês já está fechado.'; end if;
 select array_agg(x.id) into picked from (
   select k.id from contributions k
   where k.kind='Dízimo' and k.status='Confirmado'
     and k.paid_on < (to_date(p_competence,'YYYY-MM') + interval '1 month')
     and not exists(select 1 from month_closing_items i where i.contribution_id = k.id)
     and tithe_cash_month(k.paid_on) = p_competence
   for update of k) x;
 if picked is null then raise exception 'Nenhuma devolução confirmada neste mês.'; end if;
 select sum(k.amount), coalesce(sum(k.amount) filter (where k.method='Dinheiro'),0),
   count(distinct coalesce(k.parishioner_id,(select q.id from parishioners q where q.linked_user_id=k.user_id limit 1),k.user_id))
   into t, c, n from contributions k where k.id = any(picked);
 if t is distinct from round(p_total,2) then
   raise exception 'Os valores mudaram enquanto você conferia. Atualize a tela e confira de novo.'; end if;
 select coalesce((select parish_percent from community_settings where id=1),60) into pct;
 select name into who from profiles where id = auth.uid();
 insert into month_closings(competence,total,cash,pix,givers,parish_percent,parish_amount,chapel_amount,closed_by,closer_name)
 values(p_competence,t,c,t-c,n,pct,round(t*pct/100,2),t-round(t*pct/100,2),auth.uid(),coalesce(who,'Equipe')) returning id into cid;
 insert into month_closing_items(contribution_id,closing_id) select unnest(picked), cid;
 insert into audit_log(user_id,user_name,entity,row_id,action,summary)
 values(auth.uid(),coalesce(who,'Equipe'),'fechamento',cid,'fechou o mês',p_competence||' · R$ '||replace(t::text,'.',','));
 return cid;
end $$;
revoke all on function public.close_month(text,numeric) from public, anon;
grant execute on function public.close_month(text,numeric) to authenticated;

create function public.reopen_month(p_competence text) returns void
language plpgsql security definer set search_path=public as $$
declare who text; r public.month_closings%rowtype;
begin
 if not has_role(array['admin']) then raise exception 'Somente o Administrador pode reabrir o mês.'; end if;
 delete from month_closings where competence = p_competence returning * into r;
 if r.id is null then raise exception 'Este mês não está fechado.'; end if;
 select name into who from profiles where id = auth.uid();
 insert into audit_log(user_id,user_name,entity,row_id,action,summary)
 values(auth.uid(),coalesce(who,'Equipe'),'fechamento',r.id,'reabriu o mês',p_competence||' · era R$ '||replace(r.total::text,'.',','));
end $$;
revoke all on function public.reopen_month(text) from public, anon;
grant execute on function public.reopen_month(text) to authenticated;

-- Lançamento de mês fechado não muda (excluir é barrado também pela chave estrangeira).
create function public.lock_closed_contribution() returns trigger
language plpgsql security definer set search_path=public as $$
begin
 if exists(select 1 from month_closing_items where contribution_id = old.id) then
   raise exception 'Este lançamento está em um mês fechado.'; end if;
 if tg_op = 'DELETE' then return old; end if;
 return new;
end $$;
create trigger a_lock_closed_contribution before update or delete on public.contributions
 for each row execute function public.lock_closed_contribution();

-- Desfazer engano: sem comprovante e mês aberto. Pastoral só o que ela mesma lançou.
-- A exclusão fica registrada no histórico de alterações.
create policy contributions_delete on public.contributions for delete to authenticated using (
  proof_path is null and (public.has_role(array['admin'])
    or (public.has_role(array['agente_pastoral']) and user_id = auth.uid() and parishioner_id is not null)));
grant delete on public.contributions to authenticated;
commit;
