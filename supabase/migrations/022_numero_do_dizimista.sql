-- 022 — O fiel vê o próprio número de dizimista (nº do envelope) ao lado do nome.
-- Devolve SOMENTE o número do cadastro ligado à conta de quem pergunta (RLS de
-- parishioners continua fechada para o dizimista).
create or replace function public.my_envelope() returns text
language sql stable security definer set search_path=public as $$
 select external_code from parishioners
 where linked_user_id = auth.uid() and external_code is not null and trim(external_code) <> ''
 limit 1
$$;
revoke all on function public.my_envelope() from public, anon;
grant execute on function public.my_envelope() to authenticated;
