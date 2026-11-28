-- Instalação inicial SOMENTE no novo projeto dedicado da Capela.
-- Não executar em banco-principal, Delivox ou projeto com dados existentes.
begin;
do $$ begin
 if exists(select 1 from information_schema.tables where table_schema='public' and table_type='BASE TABLE') then
  raise exception 'Instalação cancelada: public já contém tabelas. Confira o projeto e aplique apenas migrações pendentes.';
 end if;
end $$;

-- Migração: 001_community.sql
-- Execute uma vez no SQL Editor de um novo projeto Supabase.
create extension if not exists btree_gist;
create table public.profiles(id uuid primary key references auth.users on delete cascade,name text not null default '',email text,role text not null default 'consulta' check(role in ('consulta','secretaria','tesouraria','admin')),approved boolean not null default false,created_at timestamptz not null default now());
create function public.handle_new_user() returns trigger language plpgsql security definer set search_path=public as $$ begin insert into public.profiles(id,name,email) values(new.id,coalesce(new.raw_user_meta_data->>'full_name',new.raw_user_meta_data->>'name','Novo membro'),new.email);return new;end $$;
create trigger new_user after insert on auth.users for each row execute function public.handle_new_user();
create function public.has_role(roles text[]) returns boolean language sql stable security definer set search_path=public as $$ select exists(select 1 from profiles where id=auth.uid() and approved and role=any(roles)) $$;
create function public.is_member() returns boolean language sql stable security definer set search_path=public as $$ select public.has_role(array['consulta','secretaria','tesouraria','admin']) $$;
alter table public.profiles enable row level security;
create policy profile_read on public.profiles for select to authenticated using(id=auth.uid() or public.has_role(array['admin']));
create function public.manage_member(member_id uuid,new_role text,new_approved boolean) returns void language plpgsql security definer set search_path=public as $$ begin
 if not public.has_role(array['admin']) then raise exception 'Acesso negado';end if;
 if member_id=auth.uid() then raise exception 'Seu próprio acesso é protegido';end if;
 update profiles set role=new_role,approved=new_approved where id=member_id;
end $$;
revoke all on function public.manage_member(uuid,text,boolean) from public;
grant execute on function public.manage_member(uuid,text,boolean) to authenticated;
create table public.events(id uuid primary key default gen_random_uuid(),title text not null check(length(title) between 1 and 150),type text not null check(type in ('Casamento','Palestra','Retiro','Celebração','Missa','Culto da Palavra','Promoção','Evento','Encontro')),date date not null,start_time time not null,end_time time not null check(end_time>start_time),status text not null default 'Confirmado' check(status in ('Confirmado','Pendente','Cancelado')),contributor boolean not null default false,amount numeric(10,2) not null default 0,contact text check(length(contact)<=150),notes text check(length(notes)<=2000),created_by uuid not null references profiles(id) default auth.uid(),creator_name text not null default '',created_at timestamptz not null default now(),updated_at timestamptz not null default now(),updated_by uuid references profiles(id),exclude using gist(tsrange(date+start_time,date+end_time,'[)') with &&) where(status<>'Cancelado'));
create function public.stamp_event() returns trigger language plpgsql security definer set search_path=public as $$ begin
 if tg_op='INSERT' then new.created_by:=auth.uid();new.created_at:=now();select name into new.creator_name from profiles where id=auth.uid();else new.created_by:=old.created_by;new.created_at:=old.created_at;new.creator_name:=old.creator_name;end if;
 new.amount:=case when new.type='Casamento' then case when new.contributor then 150 else 350 end else 0 end;new.updated_at:=now();new.updated_by:=auth.uid();return new;
end $$;
create trigger stamp_event before insert or update on public.events for each row execute function public.stamp_event();
alter table public.events enable row level security;
create policy events_read on public.events for select to authenticated using(public.is_member());
create policy events_insert on public.events for insert to authenticated with check(public.has_role(array['admin','secretaria']));
create policy events_update on public.events for update to authenticated using(public.has_role(array['admin','secretaria'])) with check(public.has_role(array['admin','secretaria']));
create table public.parishioners(id uuid primary key default gen_random_uuid(),name text not null check(length(name) between 1 and 150),email text,phone text,birthday date check(birthday<=current_date),notes text,active boolean not null default true,created_by uuid not null references profiles(id) default auth.uid(),created_at timestamptz not null default now());
alter table public.parishioners enable row level security;
create policy parishioners_read on public.parishioners for select to authenticated using(public.has_role(array['admin','tesouraria']));
create policy parishioners_insert on public.parishioners for insert to authenticated with check(public.has_role(array['admin','tesouraria']) and created_by=auth.uid());
create policy parishioners_update on public.parishioners for update to authenticated using(public.has_role(array['admin','tesouraria'])) with check(public.has_role(array['admin','tesouraria']));
create table public.contributions(id uuid primary key default gen_random_uuid(),kind text not null check(kind in ('Dízimo','Oferta')),amount numeric(10,2) not null check(amount>0),paid_on date not null check(paid_on<=current_date),competence text not null check(competence ~ '^\d{4}-(0[1-9]|1[0-2])$'),parishioner_id uuid references parishioners(id),user_id uuid not null references profiles(id) default auth.uid(),proof_path text,status text not null default 'Pendente' check(status in ('Pendente','Confirmado')),confirmed_by uuid references profiles(id),confirmed_at timestamptz,created_at timestamptz not null default now());
alter table public.contributions enable row level security;
create policy contributions_read on public.contributions for select to authenticated using(public.is_member() and (user_id=auth.uid() or public.has_role(array['admin','tesouraria'])));
create policy contributions_insert on public.contributions for insert to authenticated with check(public.is_member() and user_id=auth.uid() and status='Pendente' and confirmed_by is null and confirmed_at is null and (parishioner_id is null or public.has_role(array['admin','tesouraria'])) and (proof_path is null or proof_path like auth.uid()::text||'/%'));
create policy contributions_update on public.contributions for update to authenticated using(public.has_role(array['admin','tesouraria'])) with check(public.has_role(array['admin','tesouraria']));
create function public.confirm_contribution() returns trigger language plpgsql security definer set search_path=public as $$ begin
 new.user_id:=old.user_id;new.created_at:=old.created_at;
 if new.status='Confirmado' then new.confirmed_by:=auth.uid();new.confirmed_at:=now();else new.confirmed_by:=null;new.confirmed_at:=null;end if;return new;
end $$;
create trigger confirm_contribution before update on public.contributions for each row execute function public.confirm_contribution();
create table public.announcements(id uuid primary key default gen_random_uuid(),title text not null check(length(title) between 1 and 150),body text not null check(length(body)<=5000),category text not null default 'Comunicado',created_by uuid not null references profiles(id) default auth.uid(),created_at timestamptz not null default now());
alter table public.announcements enable row level security;
create policy announcements_read on public.announcements for select to authenticated using(public.is_member());
create policy announcements_insert on public.announcements for insert to authenticated with check(public.has_role(array['admin','secretaria']) and created_by=auth.uid());
create table public.community_settings(id int primary key check(id=1),pix_key text check(length(pix_key)<=77),pix_name text check(length(pix_name)<=25),pix_city text check(length(pix_city)<=15));
alter table public.community_settings enable row level security;
create policy settings_read on public.community_settings for select to authenticated using(public.is_member());
create policy settings_insert on public.community_settings for insert to authenticated with check(public.has_role(array['admin']));
create policy settings_update on public.community_settings for update to authenticated using(public.has_role(array['admin'])) with check(public.has_role(array['admin']));
create table public.push_subscriptions(id uuid primary key default gen_random_uuid(),user_id uuid not null references profiles(id) on delete cascade,endpoint text unique not null,subscription jsonb not null,created_at timestamptz not null default now());
alter table public.push_subscriptions enable row level security;
create policy push_own on public.push_subscriptions for all to authenticated using(user_id=auth.uid() and public.is_member()) with check(user_id=auth.uid() and public.is_member());
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types) values('receipts','receipts',false,10485760,array['image/jpeg','image/png','application/pdf']);
create policy receipts_insert on storage.objects for insert to authenticated with check(bucket_id='receipts' and (storage.foldername(name))[1]=auth.uid()::text and public.is_member());
create policy receipts_read on storage.objects for select to authenticated using(bucket_id='receipts' and public.is_member() and ((storage.foldername(name))[1]=auth.uid()::text or public.has_role(array['admin','tesouraria'])));
create policy receipts_delete_own on storage.objects for delete to authenticated using(bucket_id='receipts' and (storage.foldername(name))[1]=auth.uid()::text and public.is_member() and not exists(select 1 from public.contributions where proof_path=name));
grant select on public.profiles to authenticated;
grant select,insert,update on public.events,public.parishioners,public.contributions,public.community_settings to authenticated;
grant select,insert on public.announcements to authenticated;
grant select,insert,update,delete on public.push_subscriptions to authenticated;
revoke all on public.profiles,public.events,public.parishioners,public.contributions,public.announcements,public.community_settings,public.push_subscriptions from anon;
-- Depois de cadastrar e confirmar o e-mail do proprietário, promova SOMENTE pelo SQL Editor:
-- update public.profiles set role='admin', approved=true where email='douglas_sistemas2010@hotmail.com';


-- Migração: 002_profiles.sql
-- Execute depois de 001_community.sql. Atualiza apenas os perfis e suas politicas.
-- Contas legadas de consulta/tesouraria voltam para aprovacao para evitar ampliar acesso.

alter table public.profiles drop constraint profiles_role_check;
update public.profiles set role='conselho_administrativo' where role='secretaria';
update public.profiles set role='conselho_economico',approved=false where role='tesouraria';
update public.profiles set role='pastoral_dizimo',approved=false where role='consulta';
alter table public.profiles alter column role set default 'pastoral_dizimo';
alter table public.profiles add constraint profiles_role_check check(role in ('admin','conselho_administrativo','conselho_economico','pastoral_dizimo'));
create or replace function public.is_member() returns boolean language sql stable security definer set search_path=public as $$ select public.has_role(array['admin','conselho_administrativo','conselho_economico','pastoral_dizimo']) $$;
drop policy events_insert on public.events;
create policy events_insert on public.events for insert to authenticated with check(public.has_role(array['admin','conselho_administrativo']));
drop policy events_update on public.events;
create policy events_update on public.events for update to authenticated using(public.has_role(array['admin','conselho_administrativo'])) with check(public.has_role(array['admin','conselho_administrativo']));
drop policy parishioners_read on public.parishioners;
create policy parishioners_read on public.parishioners for select to authenticated using(public.has_role(array['admin','conselho_economico','pastoral_dizimo']));
drop policy parishioners_insert on public.parishioners;
create policy parishioners_insert on public.parishioners for insert to authenticated with check(public.has_role(array['admin','conselho_economico','pastoral_dizimo']) and created_by=auth.uid());
drop policy parishioners_update on public.parishioners;
create policy parishioners_update on public.parishioners for update to authenticated using(public.has_role(array['admin','conselho_economico','pastoral_dizimo'])) with check(public.has_role(array['admin','conselho_economico','pastoral_dizimo']));
drop policy contributions_read on public.contributions;
create policy contributions_read on public.contributions for select to authenticated using(public.is_member() and (user_id=auth.uid() or public.has_role(array['admin','conselho_economico','pastoral_dizimo'])));
drop policy contributions_insert on public.contributions;
create policy contributions_insert on public.contributions for insert to authenticated with check(public.is_member() and user_id=auth.uid() and status='Pendente' and confirmed_by is null and confirmed_at is null and (parishioner_id is null or public.has_role(array['admin','conselho_economico','pastoral_dizimo'])) and (proof_path is null or proof_path like auth.uid()::text||'/%'));
drop policy contributions_update on public.contributions;
create policy contributions_update on public.contributions for update to authenticated using(public.has_role(array['admin','conselho_economico'])) with check(public.has_role(array['admin','conselho_economico']));
drop policy announcements_insert on public.announcements;
create policy announcements_insert on public.announcements for insert to authenticated with check(public.has_role(array['admin','conselho_administrativo']) and created_by=auth.uid());
drop policy receipts_read on storage.objects;
create policy receipts_read on storage.objects for select to authenticated using(bucket_id='receipts' and public.is_member() and ((storage.foldername(name))[1]=auth.uid()::text or public.has_role(array['admin','conselho_economico','pastoral_dizimo'])));


-- Migração: 003_owner.sql
-- Depois das migrações 001 e 002, no projeto dedicado da capela.
-- A identidade do proprietário é definida pelo e-mail confirmado pelo Auth,
-- nunca por metadados de cadastro ou pelo apelido digitado na interface.

create function public.bootstrap_owner() returns trigger
language plpgsql security definer set search_path=public as $$
begin
  if lower(new.email) = 'douglas_sistemas2010@hotmail.com'
     and new.email_confirmed_at is not null then
    insert into public.profiles(id,name,email,role,approved)
    values(new.id,'Douglas Araujo Gomes',new.email,'admin',true)
    on conflict(id) do update set
      name='Douglas Araujo Gomes',email=excluded.email,role='admin',approved=true;
  end if;
  return new;
end $$;
revoke all on function public.bootstrap_owner() from public;
-- O nome zz_ garante execução depois do gatilho new_user já existente.
create trigger zz_capela_owner_insert after insert on auth.users
for each row execute function public.bootstrap_owner();
create trigger zz_capela_owner_confirm after update of email_confirmed_at on auth.users
for each row when (old.email_confirmed_at is distinct from new.email_confirmed_at)
execute function public.bootstrap_owner();
-- Contempla também o proprietário, se já tiver confirmado seu cadastro.
insert into public.profiles(id,name,email,role,approved)
select id,'Douglas Araujo Gomes',email,'admin',true from auth.users
where lower(email)='douglas_sistemas2010@hotmail.com' and email_confirmed_at is not null
on conflict(id) do update set
name='Douglas Araujo Gomes',email=excluded.email,role='admin',approved=true;


-- Migração: 004_notifications.sql
-- Depois de 001, 002 e 003. Apenas no projeto dedicado da capela.

alter table public.push_subscriptions add constraint push_endpoint_matches check(subscription ? 'endpoint' and endpoint=subscription->>'endpoint');
create function public.notification_allowed(p_category text) returns boolean
language sql stable security definer set search_path=public as $$
 select case
 when p_category in ('aniversario','lembrete_dizimo','lembrete_oferta') then public.has_role(array['admin','pastoral_dizimo'])
 when p_category in ('recebimento_dizimo','recebimento_oferta') then public.has_role(array['admin','conselho_economico'])
 when p_category in ('promocao','comunicado','celebracao') then public.has_role(array['admin','conselho_administrativo'])
 else false end
$$;
create table public.notification_controls(category text primary key check(category in ('aniversario','recebimento_dizimo','recebimento_oferta','lembrete_dizimo','lembrete_oferta','promocao','comunicado','celebracao')),enabled boolean not null default true);
insert into public.notification_controls(category) values('aniversario'),('recebimento_dizimo'),('recebimento_oferta'),('lembrete_dizimo'),('lembrete_oferta'),('promocao'),('comunicado'),('celebracao');
alter table public.notification_controls enable row level security;
create policy notification_controls_read on public.notification_controls for select to authenticated using(public.is_member());
create policy notification_controls_update on public.notification_controls for update to authenticated using(public.has_role(array['admin'])) with check(public.has_role(array['admin']));
create table public.notification_preferences(user_id uuid not null references public.profiles(id) on delete cascade,category text not null references public.notification_controls(category),enabled boolean not null default true,primary key(user_id,category));
alter table public.notification_preferences enable row level security;
create policy notification_preferences_own on public.notification_preferences for all to authenticated using(user_id=auth.uid() and public.is_member()) with check(user_id=auth.uid() and public.is_member());

alter table public.parishioners add column linked_user_id uuid references public.profiles(id);
create function public.protect_parishioner_link() returns trigger language plpgsql security definer set search_path=public as $$
begin
 if not public.has_role(array['admin']) and
 ((tg_op='INSERT' and new.linked_user_id is not null) or (tg_op='UPDATE' and new.linked_user_id is distinct from old.linked_user_id))
 then raise exception 'Somente o Administrador pode vincular um dizimista a uma conta';end if;
 return new;
end $$;
create trigger protect_parishioner_link before insert or update on public.parishioners for each row execute function public.protect_parishioner_link();
create function public.link_parishioner_account(p_person_id uuid,p_user_id uuid) returns void language plpgsql security definer set search_path=public as $$
begin
 if not public.has_role(array['admin']) then raise exception 'Acesso negado';end if;
 if p_user_id is not null and not exists(select 1 from profiles where id=p_user_id and approved) then raise exception 'A conta precisa estar aprovada';end if;
 update parishioners set linked_user_id=p_user_id where id=p_person_id;
 if not found then raise exception 'Dizimista não encontrado';end if;
end $$;
create function public.notification_recipients() returns table(id uuid,name text,role text,email text) language sql stable security definer set search_path=public as $$ select p.id,p.name,p.role,case when public.has_role(array['admin']) then p.email else null end from public.profiles p where p.approved and public.is_member() order by p.name $$;

create table public.notification_campaigns(
 id uuid primary key default gen_random_uuid(),request_id uuid unique not null,
 category text not null references public.notification_controls(category),title text not null check(length(title) between 1 and 80),body text not null check(length(body) between 1 and 240),
 audience text not null check(audience in ('todos','pessoa','admin','conselho_administrativo','conselho_economico','pastoral_dizimo')),recipient_id uuid references public.profiles(id),contribution_id uuid references public.contributions(id),
 scheduled_at timestamptz not null default now(),created_at timestamptz not null default now(),created_by uuid not null references public.profiles(id),creator_name text not null,
 status text not null default 'queued' check(status in ('queued','processing','completed','partial','failed','cancelled')),
 accepted_count int not null default 0,failed_count int not null default 0,skipped_count int not null default 0,unknown_count int not null default 0,error_message text,
 processing_started_at timestamptz,finished_at timestamptz
);
create index notification_campaigns_due on public.notification_campaigns(scheduled_at) where status='queued';
alter table public.notification_campaigns enable row level security;
create policy notification_campaigns_read on public.notification_campaigns for select to authenticated using(public.notification_allowed(category));
create table public.notification_deliveries(
 id uuid primary key default gen_random_uuid(),campaign_id uuid not null references public.notification_campaigns(id),subscription_id uuid references public.push_subscriptions(id) on delete set null,user_id uuid not null references public.profiles(id),
 status text not null default 'pending' check(status in ('pending','sending','accepted','failed','skipped','unknown')),http_status int,processed_at timestamptz,unique(campaign_id,subscription_id)
);
alter table public.notification_deliveries enable row level security;
create policy notification_deliveries_read on public.notification_deliveries for select to authenticated using(exists(select 1 from public.notification_campaigns c where c.id=campaign_id and public.notification_allowed(c.category)));

create function public.queue_notification(p_category text,p_title text,p_body text,p_audience text,p_recipient uuid,p_contribution uuid,p_scheduled_at timestamptz,p_request_id uuid) returns uuid
language plpgsql security definer set search_path=public as $$
declare result uuid; target uuid; item contributions%rowtype; person_name text;
begin
 if not public.notification_allowed(p_category) then raise exception 'Seu perfil não pode enviar este assunto';end if;
 select id into result from notification_campaigns where request_id=p_request_id and created_by=auth.uid();
 if result is not null then return result;end if;
 if not exists(select 1 from notification_controls where category=p_category and enabled) then raise exception 'Assunto pausado pelo Administrador';end if;
 if p_scheduled_at is not null and (p_scheduled_at<=now() or p_scheduled_at>now()+interval '366 days') then raise exception 'Agende para um horário futuro, em até um ano';end if;
 if p_category in ('recebimento_dizimo','recebimento_oferta') then
   select * into item from contributions where id=p_contribution and status='Confirmado';
   if not found then raise exception 'Selecione um pagamento confirmado';end if;
   if (p_category='recebimento_dizimo' and item.kind<>'Dízimo') or (p_category='recebimento_oferta' and item.kind<>'Oferta') then raise exception 'O assunto não corresponde ao pagamento';end if;
   if item.parishioner_id is null then target:=item.user_id;else select linked_user_id into target from parishioners where id=item.parishioner_id;end if;
   if target is null then raise exception 'Vincule o dizimista à conta correta em Notificações > Controle geral';end if;
   p_title:=case when p_category='recebimento_dizimo' then 'Sua contribuição foi conferida' else 'Sua oferta foi conferida' end;
   p_body:=case when p_category='recebimento_dizimo' then 'Agradecemos seu dízimo. Acesse o app para consultar a confirmação e os detalhes.' else 'Agradecemos sua oferta. Acesse o app para consultar a confirmação e os detalhes.' end;
   p_audience:='pessoa';
 else
   p_contribution:=null;
   if p_category='aniversario' then p_audience:='pessoa';end if;
   if p_audience='pessoa' then target:=p_recipient;else target:=null;end if;
 end if;
 if p_audience='pessoa' and not exists(select 1 from profiles where id=target and approved) then raise exception 'Escolha uma conta aprovada como destinatário';end if;
 select name into person_name from profiles where id=auth.uid();
 insert into notification_campaigns(request_id,category,title,body,audience,recipient_id,contribution_id,scheduled_at,created_by,creator_name)
 values(p_request_id,p_category,trim(p_title),trim(p_body),p_audience,target,p_contribution,coalesce(p_scheduled_at,now()),auth.uid(),person_name) returning id into result;
 return result;
end $$;
create function public.cancel_notification(p_id uuid) returns void language plpgsql security definer set search_path=public as $$
begin
 update notification_campaigns set status='cancelled',finished_at=now() where id=p_id and status='queued' and public.notification_allowed(category);
 if not found then raise exception 'O aviso não está na fila ou você não tem acesso. Envios já iniciados não podem ser desfeitos';end if;
end $$;

-- As funções de processamento só podem ser executadas pela Edge Function com service_role.
create function public.claim_notification(p_id uuid) returns setof public.notification_campaigns language plpgsql security definer set search_path=public as $$
declare item notification_campaigns%rowtype;
begin
 select * into item from notification_campaigns where id=p_id for update skip locked;
 if not found or item.scheduled_at>now() then return;end if;
 if item.status='processing' and item.processing_started_at<now()-interval '10 minutes' then
  update notification_deliveries set status='unknown',processed_at=now() where campaign_id=p_id and status='sending';
 elsif item.status<>'queued' then return;end if;
 if not exists(select 1 from notification_controls where category=item.category and enabled) then
  update notification_campaigns set status='cancelled',error_message='Assunto pausado pelo Administrador',finished_at=now() where id=p_id;return;
 end if;
 return query update notification_campaigns set status='processing',processing_started_at=now() where id=p_id returning *;
end $$;
create function public.claim_notification_delivery(p_id uuid) returns text language plpgsql security definer set search_path=public as $$
declare item notification_deliveries%rowtype; campaign notification_campaigns%rowtype; deliver boolean;
begin
 select * into item from notification_deliveries where id=p_id and status='pending' for update skip locked;
 if not found then return 'skipped';end if;
 select * into campaign from notification_campaigns where id=item.campaign_id;
 deliver:=exists(select 1 from profiles where id=item.user_id and approved)
 and exists(select 1 from notification_controls where category=campaign.category and enabled)
 and not exists(select 1 from notification_preferences where user_id=item.user_id and category=campaign.category and not enabled)
 and exists(select 1 from push_subscriptions where id=item.subscription_id and user_id=item.user_id)
 and campaign.status='processing';
 update notification_deliveries set status=case when deliver then 'sending' else 'skipped' end,processed_at=now() where id=p_id;
 return case when deliver then 'sending' else 'skipped' end;
end $$;
revoke all on function public.queue_notification(text,text,text,text,uuid,uuid,timestamptz,uuid),public.cancel_notification(uuid),public.notification_recipients(),public.link_parishioner_account(uuid,uuid) from public;
grant execute on function public.queue_notification(text,text,text,text,uuid,uuid,timestamptz,uuid),public.cancel_notification(uuid),public.notification_recipients(),public.link_parishioner_account(uuid,uuid) to authenticated;
revoke all on function public.claim_notification(uuid),public.claim_notification_delivery(uuid) from public,authenticated,anon;
grant execute on function public.claim_notification(uuid),public.claim_notification_delivery(uuid) to service_role;
grant select,update on public.notification_controls to authenticated;
grant select,insert,update on public.notification_preferences to authenticated;
grant select on public.notification_campaigns,public.notification_deliveries to authenticated;
grant select on public.profiles,public.parishioners,public.contributions,public.notification_controls,public.notification_preferences to service_role;
grant select,insert,update on public.notification_campaigns,public.notification_deliveries to service_role;
grant select,delete on public.push_subscriptions to service_role;
revoke all on public.notification_controls,public.notification_preferences,public.notification_campaigns,public.notification_deliveries from anon;


-- Migração: 005_parishioner_import.sql
-- Lotes atômicos: somente cadastros, sem contas ou contribuições automáticas.
create table public.parishioner_imports (
 id uuid primary key default gen_random_uuid(),
 source_name text not null check(length(source_name) between 1 and 200),
 created_by uuid not null references public.profiles(id) default auth.uid(),
 created_at timestamptz not null default now(),
 inserted_count integer not null default 0,
 skipped_count integer not null default 0
);
alter table public.parishioner_imports enable row level security;
create policy imports_read on public.parishioner_imports for select to authenticated
 using(public.has_role(array['admin','conselho_economico','pastoral_dizimo']));
revoke all on public.parishioner_imports from anon,authenticated;
grant select on public.parishioner_imports to authenticated;
alter table public.parishioners add column external_code text,
 add column import_batch_id uuid references public.parishioner_imports(id),
 add column source_row integer,
 add column address text,
 add column city text,
 add column secondary_phone text,
 add column legacy_last_contribution date;
create unique index parishioners_external_code on public.parishioners(external_code) where external_code is not null;
create function public.import_parishioners(source_name text, records jsonb) returns jsonb
language plpgsql security definer set search_path=public as $$
declare batch uuid; r jsonb; n text; code text; mail text; tel text; birth date;
 added integer:=0; skipped integer:=0; line integer:=0;
begin
 if not public.has_role(array['admin','conselho_economico','pastoral_dizimo']) then raise exception 'Acesso negado'; end if;
 if records is null or jsonb_typeof(records)<>'array' then raise exception 'Lista inválida'; end if;
 if jsonb_array_length(records) not between 1 and 1000 then raise exception 'Envie entre 1 e 1000 cadastros'; end if;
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
  if exists(select 1 from parishioners p where
   (code is not null and p.external_code=code) or
   (mail is not null and lower(btrim(p.email))=mail) or
   (lower(btrim(p.name))=lower(n) and ((tel is not null and regexp_replace(p.phone,'[^0-9]','','g')=tel) or (birth is not null and p.birthday=birth) or (tel is null and birth is null))))
  then skipped:=skipped+1; continue; end if;
  insert into parishioners(name,email,phone,birthday,notes,external_code,import_batch_id,source_row,address,city,secondary_phone,legacy_last_contribution)
   values(n,mail,tel,birth,nullif(r->>'notes',''),code,batch,line,nullif(r->>'address',''),nullif(r->>'city',''),nullif(r->>'secondary_phone',''),nullif(r->>'legacy_last_contribution','')::date);
  added:=added+1;
 end loop;
 update parishioner_imports set inserted_count=added,skipped_count=skipped where id=batch;
 return jsonb_build_object('batch_id',batch,'inserted',added,'skipped',skipped);
end $$;
revoke all on function public.import_parishioners(text,jsonb) from public,anon;
grant execute on function public.import_parishioners(text,jsonb) to authenticated;

-- Migração: 006_access_channels.sql

alter table public.profiles drop constraint profiles_role_check;
-- A consolidação amplia atribuições: os antigos funcionários aguardam nova definição pelo ADM.
update public.profiles set role='dizimista',approved=false where role<>'admin';
alter table public.profiles alter column role set default 'dizimista';
alter table public.profiles add constraint profiles_role_check check(role in ('admin','agente_pastoral','dizimista'));
-- Compatibilidade com políticas/RPCs 001–005. Somente a equipe recebe permissões legadas.
create or replace function public.has_role(roles text[]) returns boolean
language sql stable security definer set search_path=public as $$
 select exists(select 1 from profiles where id=auth.uid() and approved and
 (role=any(roles) or (role='agente_pastoral' and roles && array['pastoral_dizimo','conselho_administrativo'])))
$$;
create or replace function public.is_member() returns boolean
language sql stable security definer set search_path=public as $$
 select public.has_role(array['admin','agente_pastoral','dizimista'])
$$;
alter table public.notification_campaigns drop constraint notification_campaigns_audience_check;
update public.notification_campaigns set audience='agente_pastoral'
 where audience in ('pastoral_dizimo','conselho_administrativo','conselho_economico');
alter table public.notification_campaigns add constraint notification_campaigns_audience_check
 check(audience in ('todos','pessoa','admin','agente_pastoral','dizimista'));


-- Migração: 007_staff_reservations.sql
-- Reservas são exclusivas da equipe, inclusive leitura pela API.

drop policy events_read on public.events;
create policy events_read on public.events for select to authenticated
 using(public.has_role(array['admin','agente_pastoral']));

commit;
