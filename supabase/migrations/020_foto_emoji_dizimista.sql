-- 020 — Foto ou emoji no cadastro do dizimista (30/11/2026).
-- Fotos em pasta privada: só Administrador e Agente de Pastoral veem, enviam ou apagam.
begin;
alter table public.parishioners
  add column avatar_emoji text check (avatar_emoji is null or length(avatar_emoji) <= 16),
  add column photo_path text check (photo_path is null or photo_path ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}\.jpg$');
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('people-photos','people-photos',false,307200,array['image/jpeg']);
create policy people_photos_read on storage.objects for select to authenticated
  using (bucket_id='people-photos' and public.has_role(array['admin','agente_pastoral']));
create policy people_photos_insert on storage.objects for insert to authenticated
  with check (bucket_id='people-photos' and public.has_role(array['admin','agente_pastoral'])
    and exists(select 1 from public.parishioners p where p.id::text = (storage.foldername(storage.objects.name))[1]));
create policy people_photos_delete on storage.objects for delete to authenticated
  using (bucket_id='people-photos' and public.has_role(array['admin','agente_pastoral']));
commit;
