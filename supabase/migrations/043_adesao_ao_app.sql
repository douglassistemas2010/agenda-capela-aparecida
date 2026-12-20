-- 043 (20/12/2026, pedido do Douglas): saber quem usa o app do dizimista.
-- A Pastoral e o Administrador passam a ver, na lista e na ficha, se a pessoa tem acesso ao app,
-- se já entrou, quando abriu pela última vez, se instalou no celular e em que aparelho.
--   * capela_private.app_uso: uma linha por dizimista, gravada só pela função app_uso_registrar,
--     chamada pelo próprio app quando a pessoa abre (no máximo uma vez a cada 30 minutos).
--   * app_adesao(): lista para a equipe. Une o que o app registrou com o que o Supabase Auth já
--     sabia (último login e sessões), então quem já usa aparece desde o primeiro dia.
-- Só acrescenta: nenhuma tabela, senha, sessão ou cadastro existente muda. Guarda datas e o tipo
-- de aparelho (iPhone, Android ou computador); nunca endereço IP, localização ou conteúdo.
begin;

create table capela_private.app_uso(
  parishioner_id uuid primary key references public.parishioners(id) on delete cascade,
  first_seen timestamptz not null default now(),
  last_seen timestamptz not null default now(),
  opens integer not null default 1,
  installed boolean not null default false,
  platform text check (platform in ('ios', 'android', 'computador'))
);
alter table capela_private.app_uso enable row level security;
revoke all on capela_private.app_uso from public, anon, authenticated;

-- O próprio app avisa que foi aberto. Só vale para a conta de dizimista ligada a um cadastro ativo.
create function public.app_uso_registrar(p_instalado boolean default false, p_plataforma text default null)
returns void language plpgsql security definer set search_path = public as $$
declare pid uuid; plat text := case when p_plataforma in ('ios', 'android', 'computador') then p_plataforma end;
begin
  if auth.uid() is null then return; end if;
  select p.id into pid from parishioners p
    join profiles pr on pr.id = p.linked_user_id and pr.role = 'dizimista' and pr.approved
   where p.linked_user_id = auth.uid() and p.active is not false;
  if pid is null then return; end if;
  insert into capela_private.app_uso(parishioner_id, installed, platform)
  values (pid, coalesce(p_instalado, false), plat)
  on conflict (parishioner_id) do update set
    opens = app_uso.opens + case when app_uso.last_seen < now() - interval '30 minutes' then 1 else 0 end,
    last_seen = now(),
    installed = app_uso.installed or excluded.installed,
    platform = coalesce(excluded.platform, app_uso.platform);
end $$;
revoke all on function public.app_uso_registrar(boolean, text) from public, anon;
grant execute on function public.app_uso_registrar(boolean, text) to authenticated;

-- Situação de cada dizimista ativo no app (Administrador e Pastoral do Dízimo).
--   tem_conta: já existe a conta do app ligada ao cadastro (criada na 1ª entrada).
--   senha: sem_senha | com_pin | provisoria | provisoria_vencida (mesmo critério de fiel_access_list).
create function public.app_adesao()
returns table(parishioner_id uuid, tem_conta boolean, senha text, first_seen timestamptz, last_seen timestamptz,
              opens integer, installed boolean, platform text)
language sql stable security definer set search_path = public, auth as $$
  select p.id,
    pr.id is not null,
    case
      when a.pin_hash is null then 'sem_senha'
      when a.temp_until is null then 'com_pin'
      when a.temp_until > now() then 'provisoria'
      else 'provisoria_vencida'
    end,
    least(x.first_seen, s.primeira),
    greatest(x.last_seen, u.last_sign_in_at, s.ultima),
    coalesce(x.opens, 0),
    coalesce(x.installed, false),
    x.platform
  from parishioners p
  left join fiel_access a on a.parishioner_id = p.id
  left join capela_private.app_uso x on x.parishioner_id = p.id
  left join profiles pr on pr.id = p.linked_user_id and pr.role = 'dizimista'
  left join auth.users u on u.id = pr.id
  left join lateral (
    select min(se.created_at) as primeira, max(coalesce(se.refreshed_at, se.updated_at, se.created_at)) as ultima
      from auth.sessions se where se.user_id = pr.id
  ) s on true
  where public.has_role(array['admin', 'agente_pastoral']) and p.active is not false
$$;
revoke all on function public.app_adesao() from public, anon;
grant execute on function public.app_adesao() to authenticated;

commit;
