-- 025 — Registro de alterações do cadastro: inclui CPF e identifica quando foi o
-- próprio dizimista que alterou pelo app ("Nome (dizimista, pelo app)"). Data e hora vêm de audit_log.at.
begin;
create or replace function public.audit_parishioner() returns trigger
language plpgsql security definer set search_path=public as $$
declare who text; r text; changed text[] := array[]::text[];
begin
 if new.name is distinct from old.name then changed := array_append(changed, 'nome'::text); end if;
 if new.phone is distinct from old.phone or new.secondary_phone is distinct from old.secondary_phone then changed := array_append(changed, 'telefone'::text); end if;
 if new.email is distinct from old.email then changed := array_append(changed, 'e-mail'::text); end if;
 if new.birthday is distinct from old.birthday then changed := array_append(changed, 'nascimento'::text); end if;
 if new.address is distinct from old.address or new.city is distinct from old.city then changed := array_append(changed, 'endereço'::text); end if;
 if new.cpf is distinct from old.cpf then changed := array_append(changed, 'CPF'::text); end if;
 if new.active is distinct from old.active then changed := array_append(changed, (case when new.active then 'reativado' else 'inativado' end)::text); end if;
 if new.linked_user_id is distinct from old.linked_user_id then changed := array_append(changed, 'conta do app'::text); end if;
 if new.notes is distinct from old.notes then changed := array_append(changed, 'observações'::text); end if;
 if array_length(changed, 1) is null then return null; end if;
 select name, role into who, r from profiles where id = auth.uid();
 if r = 'dizimista' then who := who || ' (dizimista, pelo app)'; end if;
 insert into audit_log(user_id, user_name, entity, row_id, person_id, action, summary)
 values (auth.uid(), coalesce(who, 'Sistema'), 'cadastro', new.id, new.id, 'editou', array_to_string(changed, ', '));
 return null;
end $$;
commit;
