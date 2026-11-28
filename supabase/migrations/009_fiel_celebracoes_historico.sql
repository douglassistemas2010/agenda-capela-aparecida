-- 009 — Visão do fiel: celebrações e histórico vinculado (28/11/2026).
-- Perfis x canais:
--  * Celebrações: leitura para qualquer membro aprovado (inclui Dizimista), app e web.
--    Somente tipos comunitários e sem contato, observações, taxa ou autor.
--    Reservas (Casamento, Palestra, Retiro, Promoção) continuam exclusivas da equipe.
--  * Histórico: o Dizimista lê as contribuições lançadas pela equipe no cadastro
--    vinculado à conta dele. Nunca as de outra pessoa.
--  * Vínculo conta <-> cadastro: Administrador e Agente de Pastoral.
begin;

create function public.community_celebrations(p_from date, p_to date)
returns table(id uuid, title text, date date, start_time time, end_time time, type text)
language sql stable security definer set search_path=public as $$
 select e.id, e.title, e.date, e.start_time, e.end_time, e.type
 from public.events e
 where public.is_member()
   and e.status <> 'Cancelado'
   and e.type in ('Missa','Culto da Palavra','Celebração','Evento','Encontro')
   and e.date between p_from and least(p_to, p_from + 120)
 order by e.date, e.start_time
$$;
revoke all on function public.community_celebrations(date,date) from public, anon;
grant execute on function public.community_celebrations(date,date) to authenticated;

-- Cadastros vinculados à conta logada (security definer: o Dizimista não lê parishioners).
create function public.my_parishioner_ids() returns setof uuid
language sql stable security definer set search_path=public as $$
 select p.id from public.parishioners p
 where p.linked_user_id = auth.uid() and public.is_member()
$$;
revoke all on function public.my_parishioner_ids() from public, anon;
grant execute on function public.my_parishioner_ids() to authenticated;

create policy contributions_read_linked on public.contributions for select to authenticated
 using (parishioner_id in (select public.my_parishioner_ids()));

-- Vínculo também pela Pastoral.
create or replace function public.link_parishioner_account(p_person_id uuid,p_user_id uuid) returns void
language plpgsql security definer set search_path=public as $$
begin
 if not public.has_role(array['admin','agente_pastoral']) then raise exception 'Acesso negado';end if;
 if p_user_id is not null and not exists(select 1 from profiles where id=p_user_id and approved) then raise exception 'A conta precisa estar aprovada';end if;
 if p_user_id is not null and exists(select 1 from parishioners where linked_user_id=p_user_id and id<>p_person_id)
  then raise exception 'Esta conta já está vinculada a outro dizimista';end if;
 update parishioners set linked_user_id=p_user_id where id=p_person_id;
 if not found then raise exception 'Dizimista não encontrado';end if;
end $$;

create or replace function public.protect_parishioner_link() returns trigger
language plpgsql security definer set search_path=public as $$
begin
 if not public.has_role(array['admin','agente_pastoral']) and
 ((tg_op='INSERT' and new.linked_user_id is not null) or (tg_op='UPDATE' and new.linked_user_id is distinct from old.linked_user_id))
 then raise exception 'Somente Administrador ou Agente de Pastoral pode vincular um dizimista a uma conta';end if;
 return new;
end $$;

-- Contas de fiéis aprovadas, para a equipe escolher o vínculo (e-mail só para a equipe).
create function public.dizimista_accounts() returns table(id uuid, name text, email text)
language sql stable security definer set search_path=public as $$
 select p.id, p.name, p.email from public.profiles p
 where p.approved and p.role='dizimista' and public.has_role(array['admin','agente_pastoral'])
 order by p.name
$$;
revoke all on function public.dizimista_accounts() from public, anon;
grant execute on function public.dizimista_accounts() to authenticated;

commit;
