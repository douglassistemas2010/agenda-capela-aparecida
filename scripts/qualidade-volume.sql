-- QUALIDADE (banco-principal): completa com dados FICTÍCIOS até as mesmas quantidades da produção em
-- 20/12/2026: 173 dizimistas (143 com nascimento, 25 com telefone) e 214 celebrações na agenda.
-- Nenhum nome, telefone ou data vem do banco real. Pode rodar de novo: não duplica.
-- Nunca rodar na produção: a trava abaixo recusa qualquer banco com cadastro fora da faixa de teste (9xxx).
begin;
do $$ begin
 if not exists(select 1 from public.profiles where login = 'adm.teste') or exists(select 1 from public.parishioners where external_code !~ '^9')
 then raise exception 'Este não é o banco de qualidade'; end if;
end $$;
select set_config('request.jwt.claim.sub', id::text, true), set_config('request.jwt.claims', json_build_object('sub', id, 'role', 'authenticated')::text, true)
 from public.profiles where login = 'adm.teste';
insert into public.parishioners(external_code, name, birthday, phone, address, city, legacy_last_contribution, created_by)
select (9200 + n)::text,
 (array['Alice','Benedito','Clara','Diego','Edna','Fausto','Gilda','Heitor','Irene','João','Karina','Leandro','Marta','Nelson','Olga','Pedro','Rita'])[1 + (n - 1) % 17]
  || ' ' || (array['Exemplo','Modelo','Ensaio','Amostra','Teste','Simulado','Treino','Rascunho','Hipótese'])[1 + (n - 1) / 17] || ' Fictício',
 case when n <= 123 then make_date(1936 + (n * 7) % 70, 1 + (n * 5) % 12, 1 + (n * 11) % 28) end,
 case when n <= 5 then '4490000010' || n end, -- 0000 no meio: telefone que não existe
 'Rua de Teste, ' || n, 'Palotina',
 case when n <= 3 then null when n <= 110 then current_date - 45 - (n % 90) when n <= 140 then current_date - 130 - (n % 200) else current_date - 400 - n end,
 auth.uid()
from generate_series(1, 153) n where not exists(select 1 from public.parishioners p where p.external_code = (9200 + n)::text);
-- Celebração toda semana, seguindo a última da agenda, e dois casamentos.
insert into public.events(title, type, date, start_time, end_time, status, created_by, creator_name)
select t, t, d, '19:30', '20:30', 'Confirmado', auth.uid(), 'Administrador Teste'
from (select case when w % 2 = 0 then 'Missa' else 'Culto da Palavra' end t, (select max(date) from public.events) + w * 7 d
 from generate_series(1, (select greatest(0, 212 - count(*)) from public.events where type <> 'Casamento')::int) w) x;
insert into public.events(title, type, date, start_time, end_time, status, created_by, creator_name)
select 'Casamento fictício ' || n, 'Casamento', current_date + 5 + n * 7, '16:00', '17:00', 'Confirmado', auth.uid(), 'Administrador Teste'
from generate_series(1, 2) n where not exists(select 1 from public.events where title = 'Casamento fictício ' || n);
do $$ begin
 if (select (count(*), count(birthday), count(phone)) from public.parishioners) <> (173::bigint, 143::bigint, 25::bigint) then raise exception 'Dizimistas: quantidade inesperada'; end if;
 if (select count(*) from public.events) <> 214 then raise exception 'Agenda: quantidade inesperada'; end if;
end $$;
commit;
