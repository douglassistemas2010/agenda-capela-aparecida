-- 018 — Pacote de melhorias aprovado pelo Douglas (29/11/2026).
-- 1) Fiel liga a conta ao cadastro sozinho (nº do envelope + nascimento) e é
--    aprovado na hora. Máximo de 5 tentativas erradas por dia.
-- 2) Dinheiro lançado pela equipe entra já Confirmado (Pix segue em conferência).
-- 3) Observação curta no lançamento (ex.: "Coleta da missa de domingo").
-- 4) Histórico de alterações (quem lançou/confirmou/editou), visível à equipe.
-- 5) Lembrete mensal automático (função chamada pelo agendador).
begin;

-- 1) Vínculo pelo próprio fiel -------------------------------------------
create table public.claim_attempts(
  user_id uuid not null references public.profiles(id) on delete cascade,
  at timestamptz not null default now()
);
alter table public.claim_attempts enable row level security; -- sem políticas: só via função
revoke all on public.claim_attempts from anon, authenticated;

-- O gatilho de proteção aceita o vínculo feito pela função de autoatendimento.
create or replace function public.protect_parishioner_link() returns trigger
language plpgsql security definer set search_path=public as $$
begin
 if coalesce(current_setting('capela.self_claim', true), '') = '1' then return new; end if;
 if not public.has_role(array['admin','agente_pastoral']) and
 ((tg_op='INSERT' and new.linked_user_id is not null) or (tg_op='UPDATE' and new.linked_user_id is distinct from old.linked_user_id))
 then raise exception 'Somente Administrador ou Agente de Pastoral pode vincular um dizimista a uma conta';end if;
 return new;
end $$;

-- Retorna: ok:<nome> | ja_vinculado | nao_confere | ocupado | bloqueado
create function public.claim_parishioner(p_code text, p_birthday date) returns text
language plpgsql security definer set search_path=public as $$
declare me uuid := auth.uid(); prof public.profiles%rowtype; target public.parishioners%rowtype; fails int;
begin
 if me is null then return 'nao_confere'; end if;
 select * into prof from profiles where id = me;
 if not found or prof.role <> 'dizimista' then return 'nao_confere'; end if;
 if exists(select 1 from parishioners where linked_user_id = me) then return 'ja_vinculado'; end if;
 select count(*) into fails from claim_attempts where user_id = me and at > now() - interval '1 day';
 if fails >= 5 then return 'bloqueado'; end if;
 select * into target from parishioners
  where external_code = trim(p_code) and birthday = p_birthday and active is not false
  limit 1;
 if not found then
   insert into claim_attempts(user_id) values(me);
   return 'nao_confere';
 end if;
 if target.linked_user_id is not null then
   insert into claim_attempts(user_id) values(me);
   return 'ocupado';
 end if;
 perform set_config('capela.self_claim', '1', true);
 update parishioners set linked_user_id = me where id = target.id;
 perform set_config('capela.self_claim', '', true);
 update profiles set approved = true,
   name = case when coalesce(trim(name), '') in ('', 'Novo membro') then target.name else name end
  where id = me;
 return 'ok:' || target.name;
end $$;
revoke all on function public.claim_parishioner(text, date) from public, anon;
grant execute on function public.claim_parishioner(text, date) to authenticated;

-- O fiel sabe se já está ligado a um cadastro (para o app mostrar o convite).
create function public.my_link_status() returns boolean
language sql stable security definer set search_path=public as $$
 select exists(select 1 from parishioners where linked_user_id = auth.uid())
$$;
revoke all on function public.my_link_status() from public, anon;
grant execute on function public.my_link_status() to authenticated;

-- 2 e 3) Dinheiro confirmado na hora + observação --------------------------
alter table public.contributions add column if not exists note text check (note is null or length(note) <= 120);

create function public.contribution_cash_confirm() returns trigger
language plpgsql security definer set search_path=public as $$
begin
 if new.status = 'Confirmado' then
   new.confirmed_by := auth.uid();
   new.confirmed_at := now();
 end if;
 return new;
end $$;
create trigger contribution_cash_confirm before insert on public.contributions
 for each row execute function public.contribution_cash_confirm();

drop policy if exists contributions_insert on public.contributions;
create policy contributions_insert on public.contributions for insert to authenticated with check (
  public.is_member() and user_id = auth.uid()
  and (parishioner_id is null or public.has_role(array['admin','agente_pastoral']))
  and (proof_path is null or proof_path like auth.uid()::text || '/%')
  and (
    (status = 'Pendente' and confirmed_by is null and confirmed_at is null)
    or (status = 'Confirmado' and method = 'Dinheiro'
        and public.has_role(array['admin','agente_pastoral']) and confirmed_by = auth.uid())
  )
);

-- 4) Histórico de alterações -------------------------------------------------
create table public.audit_log(
  id bigint generated always as identity primary key,
  at timestamptz not null default now(),
  user_id uuid,
  user_name text,
  entity text not null,
  row_id uuid,
  person_id uuid,
  action text not null,
  summary text not null
);
create index audit_log_person on public.audit_log(person_id, at desc);
alter table public.audit_log enable row level security;
create policy audit_log_read on public.audit_log for select to authenticated
  using (public.has_role(array['admin','agente_pastoral']));
grant select on public.audit_log to authenticated;
revoke insert, update, delete on public.audit_log from anon, authenticated;

create function public.audit_contribution() returns trigger
language plpgsql security definer set search_path=public as $$
declare r public.contributions%rowtype; act text; who text; s text;
begin
 r := case when tg_op = 'DELETE' then old else new end;
 select name into who from profiles where id = auth.uid();
 s := r.kind || ' R$ ' || replace(to_char(r.amount, 'FM999999990.00'), '.', ',') || ' · ' || r.competence || ' · ' || coalesce(r.method, 'Pix');
 act := case
   when tg_op = 'INSERT' then 'lançou'
   when tg_op = 'DELETE' then 'excluiu'
   when new.status is distinct from old.status then case when new.status = 'Confirmado' then 'confirmou' else 'reabriu' end
   else 'alterou' end;
 if tg_op = 'UPDATE' and act = 'alterou' and new.amount is distinct from old.amount then
   s := s || ' (antes ' || old.amount::text || ')';
 end if;
 insert into audit_log(user_id, user_name, entity, row_id, person_id, action, summary)
 values (auth.uid(), coalesce(who, 'Sistema'), 'contribuicao', r.id, r.parishioner_id, act,
         s || case when tg_op = 'INSERT' and r.status = 'Confirmado' then ' · confirmado' else '' end);
 return null;
end $$;
create trigger audit_contribution after insert or update or delete on public.contributions
 for each row execute function public.audit_contribution();

create function public.audit_parishioner() returns trigger
language plpgsql security definer set search_path=public as $$
declare who text; changed text[] := array[]::text[];
begin
 if new.name is distinct from old.name then changed := array_append(changed, 'nome'::text); end if;
 if new.phone is distinct from old.phone or new.secondary_phone is distinct from old.secondary_phone then changed := array_append(changed, 'telefone'::text); end if;
 if new.email is distinct from old.email then changed := array_append(changed, 'e-mail'::text); end if;
 if new.birthday is distinct from old.birthday then changed := array_append(changed, 'nascimento'::text); end if;
 if new.address is distinct from old.address or new.city is distinct from old.city then changed := array_append(changed, 'endereço'::text); end if;
 if new.active is distinct from old.active then changed := array_append(changed, (case when new.active then 'reativado' else 'inativado' end)::text); end if;
 if new.linked_user_id is distinct from old.linked_user_id then changed := array_append(changed, 'conta do app'::text); end if;
 if new.notes is distinct from old.notes then changed := array_append(changed, 'observações'::text); end if;
 if array_length(changed, 1) is null then return null; end if;
 select name into who from profiles where id = auth.uid();
 insert into audit_log(user_id, user_name, entity, row_id, person_id, action, summary)
 values (auth.uid(), coalesce(who, 'Sistema'), 'cadastro', new.id, new.id, 'editou', array_to_string(changed, ', '));
 return null;
end $$;
create trigger audit_parishioner after update on public.parishioners
 for each row execute function public.audit_parishioner();

-- 5) Lembrete mensal automático ------------------------------------------------
create function public.queue_monthly_tithe_reminder() returns uuid
language plpgsql security definer set search_path=public as $$
declare owner_id uuid; owner_name text; result uuid;
 months text[] := array['janeiro','fevereiro','março','abril','maio','junho','julho','agosto','setembro','outubro','novembro','dezembro'];
begin
 if not exists(select 1 from notification_controls where category = 'lembrete_dizimo' and enabled) then return null; end if;
 select id, name into owner_id, owner_name from profiles where role = 'admin' and approved order by created_at limit 1;
 if owner_id is null then return null; end if;
 insert into notification_campaigns(request_id, category, title, body, audience, scheduled_at, created_by, creator_name)
 values (gen_random_uuid(), 'lembrete_dizimo',
   'Devolução do dízimo de ' || months[extract(month from now() at time zone 'America/Sao_Paulo')::int],
   'Sua devolução do dízimo deste mês ainda está em aberto. Faça pelo app via Pix ou na celebração. Obrigado!',
   'dizimo_pendente', now(), owner_id, 'Lembrete automático')
 returning id into result;
 return result;
end $$;
revoke all on function public.queue_monthly_tithe_reminder() from public, anon, authenticated;

commit;
