-- Atualiza??o expl?cita por c?digo, preserva vazios, contas e pagamentos.
begin;
alter table public.parishioner_imports add column updated_count integer not null default 0;
alter table public.parishioners add column latest_import_notes text;
create function public.sync_parishioners(source_name text, records jsonb, update_existing boolean default false) returns jsonb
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
   update parishioners p set name=n,email=coalesce(mail,p.email),phone=coalesce(tel,p.phone),
    birthday=coalesce(birth,p.birthday),address=coalesce(nullif(r->>'address',''),p.address),
    city=coalesce(nullif(r->>'city',''),p.city),secondary_phone=coalesce(nullif(r->>'secondary_phone',''),p.secondary_phone),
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
 update parishioner_imports set inserted_count=added,skipped_count=skipped,updated_count=changed where id=batch;
 return jsonb_build_object('batch_id',batch,'inserted',added,'skipped',skipped,'updated',changed);
end $$;

revoke all on function public.sync_parishioners(text,jsonb,boolean) from public,anon;
grant execute on function public.sync_parishioners(text,jsonb,boolean) to authenticated;
commit;
