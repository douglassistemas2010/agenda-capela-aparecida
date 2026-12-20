-- 044 (20/12/2026, pedido do Douglas): vários comunicados no mesmo dia. A equipe pode fixar o mais
-- importante no topo do mural. Só acrescenta uma coluna; nenhum comunicado é alterado.
-- Aplicar ANTES de publicar o site que usa a coluna.
alter table public.announcements add column if not exists pinned boolean not null default false;
-- Quem pode mudar continua o mesmo (announcements_update: só Adm e Pastoral).
grant update (pinned) on public.announcements to authenticated;
