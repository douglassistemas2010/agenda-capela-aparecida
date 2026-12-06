-- 028 — Pedidos do Douglas em 06/12/2026.
-- 1) Reabrir mês: a Agente de Pastoral também reabre (o Adm não é etapa de aprovação).
-- 2) Painel e Financeiro atualizam sozinhos: tabelas no Realtime (respeita o RLS de leitura).
-- 3) Simulação (fase de testes): em "Ver como Dizimista", a equipe troca a senha do
--    cadastro de TESTE (envelope 9999). REMOVER antes da produção.
begin;

create or replace function public.reopen_month(p_competence text) returns void
language plpgsql security definer set search_path=public as $$
declare who text; r public.month_closings%rowtype;
begin
 if not has_role(array['admin','agente_pastoral']) then raise exception 'Somente a equipe pode reabrir o mês.'; end if;
 delete from month_closings where competence = p_competence returning * into r;
 if r.id is null then raise exception 'Este mês não está fechado.'; end if;
 select name into who from profiles where id = auth.uid();
 insert into audit_log(user_id,user_name,entity,row_id,action,summary)
 values(auth.uid(),coalesce(who,'Equipe'),'fechamento',r.id,'reabriu o mês',p_competence||' · era R$ '||replace(r.total::text,'.',','));
end $$;
revoke all on function public.reopen_month(text) from public, anon;
grant execute on function public.reopen_month(text) to authenticated;

do $$
declare t text;
begin
  foreach t in array array['contributions','month_closings','month_closing_items','parishioners','membership_requests'] loop
    if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t) then
      execute format('alter publication supabase_realtime add table public.%I', t);
    end if;
  end loop;
end $$;

create or replace function public.test_pin_change(p_pin text) returns json
language plpgsql security definer set search_path=public, extensions as $$
declare pid uuid;
begin
  if not has_role(array['admin','agente_pastoral']) then return json_build_object('status', 'negado'); end if;
  if coalesce(p_pin, '') !~ '^\d{4}$' then return json_build_object('status', 'pin_invalido'); end if;
  select id into pid from parishioners where external_code = '9999' limit 1;
  if pid is null then return json_build_object('status', 'sem_cadastro'); end if;
  insert into fiel_access(parishioner_id, pin_hash, fails, locked_until, updated_at)
  values (pid, crypt(p_pin, gen_salt('bf', 8)), 0, null, now())
  on conflict (parishioner_id) do update
    set pin_hash = excluded.pin_hash, fails = 0, locked_until = null, updated_at = now();
  return json_build_object('status', 'ok');
end $$;
revoke all on function public.test_pin_change(text) from public, anon;
grant execute on function public.test_pin_change(text) to authenticated;

commit;
