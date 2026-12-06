-- 024 — "Meus dados" do fiel dentro do app + CPF (pedido do Douglas em 06/12/2026).
-- Depois do 1º acesso (envelope + nascimento + PIN) o app abre uma tela para o fiel
-- completar CPF, celular, endereço e cidade. O nascimento só pode ser preenchido se estiver vazio.
-- CPF: só a equipe (Adm/Pastoral) e o próprio fiel leem (RLS de parishioners não muda).
begin;

alter table public.parishioners add column if not exists cpf text
  check (cpf is null or cpf ~ '^\d{11}$');

-- Dígitos verificadores do CPF.
create or replace function public.cpf_valid(p text) returns boolean
language plpgsql immutable as $$
declare d text := regexp_replace(coalesce(p, ''), '\D', '', 'g'); s int; r int; i int;
begin
  if length(d) <> 11 or d ~ '^(\d)\1{10}$' then return false; end if;
  s := 0; for i in 1..9 loop s := s + substr(d, i, 1)::int * (11 - i); end loop;
  r := (s * 10) % 11; if r = 10 then r := 0; end if;
  if r <> substr(d, 10, 1)::int then return false; end if;
  s := 0; for i in 1..10 loop s := s + substr(d, i, 1)::int * (12 - i); end loop;
  r := (s * 10) % 11; if r = 10 then r := 0; end if;
  return r = substr(d, 11, 1)::int;
end $$;

-- Dados do próprio fiel (conta ligada ao cadastro).
create or replace function public.my_profile() returns json
language plpgsql stable security definer set search_path=public as $$
declare t parishioners%rowtype;
begin
  select * into t from parishioners where linked_user_id = auth.uid() and active is not false limit 1;
  if not found then return null; end if;
  return json_build_object('name', t.name, 'number', t.external_code, 'cpf', t.cpf, 'phone', t.phone,
    'address', t.address, 'city', t.city, 'birthday', t.birthday);
end $$;
revoke all on function public.my_profile() from public, anon;
grant execute on function public.my_profile() to authenticated;

-- Grava os dados do próprio fiel. Retorna {status: ok|cpf_invalido|cpf_em_uso|celular_invalido|sem_cadastro}
create or replace function public.my_profile_save(
  p_cpf text, p_phone text, p_address text, p_city text, p_birthday date default null
) returns json
language plpgsql security definer set search_path=public as $$
declare t parishioners%rowtype; c text := nullif(regexp_replace(coalesce(p_cpf, ''), '\D', '', 'g'), '');
  ph text := nullif(regexp_replace(coalesce(p_phone, ''), '\D', '', 'g'), '');
begin
  select * into t from parishioners where linked_user_id = auth.uid() and active is not false limit 1;
  if not found then return json_build_object('status', 'sem_cadastro'); end if;
  if c is not null and not public.cpf_valid(c) then return json_build_object('status', 'cpf_invalido'); end if;
  if c is not null and exists(select 1 from parishioners where cpf = c and id <> t.id) then
    return json_build_object('status', 'cpf_em_uso');
  end if;
  if ph is not null and length(ph) not between 10 and 11 then return json_build_object('status', 'celular_invalido'); end if;
  update parishioners set
    cpf = coalesce(c, cpf),
    phone = coalesce(ph, phone),
    address = coalesce(nullif(left(btrim(p_address), 200), ''), address),
    city = coalesce(nullif(left(btrim(p_city), 80), ''), city),
    birthday = case when birthday is null and p_birthday between date '1900-01-01' and current_date
                    then p_birthday else birthday end
   where id = t.id;
  return json_build_object('status', 'ok');
end $$;
revoke all on function public.my_profile_save(text, text, text, text, date) from public, anon;
grant execute on function public.my_profile_save(text, text, text, text, date) to authenticated;

commit;
