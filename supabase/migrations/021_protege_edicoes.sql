-- 021 — O PDF da matriz não sobrescreve o que a equipe corrigiu (30/11/2026).
-- Campo alterado à mão fica protegido (manual_fields). A importação continua preenchendo
-- os demais, a última contribuição e os cadastros novos.
begin;
alter table public.parishioners add column manual_fields text[] not null default '{}';

-- Correções feitas antes desta migração (registradas no histórico).
update public.parishioners p set manual_fields = x.f
from (
  select a.person_id, array_agg(distinct m.field) f
  from public.audit_log a
  join (values ('nome','name'),('telefone','phone'),('telefone','secondary_phone'),('e-mail','email'),
    ('nascimento','birthday'),('endereço','address'),('endereço','city')) m(word,field)
    on m.word = any(string_to_array(a.summary, ', '))
  where a.entity='cadastro' and a.action='editou' and a.user_id is not null group by 1) x
where x.person_id = p.id;

create function public.mark_manual_fields() returns trigger
language plpgsql security definer set search_path=public as $$
declare f text[];
begin
 if coalesce(current_setting('capela.importing', true),'') = '1' then
   new.manual_fields := old.manual_fields; return new; end if;
 f := old.manual_fields;
 if new.name is distinct from old.name then f := array_append(f,'name'); end if;
 if new.phone is distinct from old.phone then f := array_append(f,'phone'); end if;
 if new.secondary_phone is distinct from old.secondary_phone then f := array_append(f,'secondary_phone'); end if;
 if new.email is distinct from old.email then f := array_append(f,'email'); end if;
 if new.birthday is distinct from old.birthday then f := array_append(f,'birthday'); end if;
 if new.address is distinct from old.address then f := array_append(f,'address'); end if;
 if new.city is distinct from old.city then f := array_append(f,'city'); end if;
 new.manual_fields := coalesce((select array_agg(distinct v order by v) from unnest(f) v), '{}');
 return new;
end $$;
create trigger mark_manual_fields before update on public.parishioners
 for each row execute function public.mark_manual_fields();

create or replace function public.sync_parishioners(source_name text, records jsonb, update_existing boolean default false) returns jsonb
language plpgsql security definer set search_path=public as $$
declare batch uuid; r jsonb; n text; code text; mail text; tel text; birth date;
 added integer:=0; skipped integer:=0; changed integer:=0; line integer:=0;
begin
 if not public.has_role(array['admin','conselho_economico','pastoral_dizimo']) then raise exception 'Acesso negado'; end if;
 if records is null or jsonb_typeof(records)<>'array' then raise exception 'Lista inválida'; end if;
 if jsonb_array_length(records) not between 1 and 1000 then raise exception 'Envie entre 1 e 1000 cadastros'; end if;
 if exists(select 1 from jsonb_array_elements(records) x
  where nullif(btrim(x->>'external_code'),'') is not null
  group by btrim(x->>'external_code') having count(*)>1)
 then raise exception 'Código repetido no lote'; end if;
 -- Serializa importações concorrentes para conferir duplicidade no banco.
 lock table public.parishioners in share row exclusive mode;
 perform set_config('capela.importing','1',true);
 insert into parishioner_imports(source_name) values(source_name) returning id into batch;
 for r in select value from jsonb_array_elements(records) loop
  line:=line+1;
  n:=btrim(coalesce(r->>'name','')); code:=nullif(btrim(r->>'external_code'),'');
  mail:=nullif(lower(btrim(r->>'email')),''); tel:=nullif(regexp_replace(r->>'phone','[^0-9]','','g'),'');
  birth:=nullif(r->>'birthday','')::date;
  if length(n) not between 2 and 150 or length(coalesce(code,''))>80
   or length(coalesce(mail,''))>254 or (mail is not null and mail !~ '^[^ @]+@[^ @]+\.[^ @]+$')
   or (tel is not null and length(tel) not between 10 and 15)
   or birth>current_date or length(coalesce(r->>'notes',''))>2000
   or length(coalesce(r->>'address',''))>500 or length(coalesce(r->>'city',''))>150
   or length(coalesce(r->>'secondary_phone',''))>80
  then raise exception 'Dados inválidos na linha %',line; end if;
  if code is not null and exists(select 1 from parishioners p where p.external_code=code) and update_existing then
   update parishioners p set
    name=case when 'name'=any(p.manual_fields) then p.name else n end,
    email=case when 'email'=any(p.manual_fields) then p.email else coalesce(mail,p.email) end,
    phone=case when 'phone'=any(p.manual_fields) then p.phone else coalesce(tel,p.phone) end,
    birthday=case when 'birthday'=any(p.manual_fields) then p.birthday else coalesce(birth,p.birthday) end,
    address=case when 'address'=any(p.manual_fields) then p.address else coalesce(nullif(r->>'address',''),p.address) end,
    city=case when 'city'=any(p.manual_fields) then p.city else coalesce(nullif(r->>'city',''),p.city) end,
    secondary_phone=case when 'secondary_phone'=any(p.manual_fields) then p.secondary_phone else coalesce(nullif(r->>'secondary_phone',''),p.secondary_phone) end,
    legacy_last_contribution=coalesce(nullif(r->>'legacy_last_contribution','')::date,p.legacy_last_contribution),
    latest_import_notes=nullif(r->>'notes',''),import_batch_id=batch,source_row=line
   where p.external_code=code;
   changed:=changed+1; continue;
  end if;
  if exists(select 1 from parishioners p where
   (code is not null and p.external_code=code) or
   (mail is not null and lower(btrim(p.email))=mail) or
   (lower(btrim(p.name))=lower(n) and ((tel is not null and regexp_replace(p.phone,'[^0-9]','','g')=tel) or (birth is not null and p.birthday=birth) or (tel is null and birth is null))))
  then skipped:=skipped+1; continue; end if;
  insert into parishioners(name,email,phone,birthday,notes,external_code,import_batch_id,source_row,address,city,secondary_phone,legacy_last_contribution)
   values(n,mail,tel,birth,nullif(r->>'notes',''),code,batch,line,nullif(r->>'address',''),nullif(r->>'city',''),nullif(r->>'secondary_phone',''),nullif(r->>'legacy_last_contribution','')::date);
  added:=added+1;
 end loop;
 perform set_config('capela.importing','',true);
 update parishioner_imports set inserted_count=added,skipped_count=skipped,updated_count=changed where id=batch;
 return jsonb_build_object('batch_id',batch,'inserted',added,'skipped',skipped,'updated',changed);
end $$;
commit;
