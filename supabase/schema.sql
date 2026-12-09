-- Takt: Datenbank und Schutzregeln für Supabase
-- Einmal komplett im Supabase SQL Editor ausführen (Projekt-Region: Frankfurt / eu-central-1).

-- 1) Einträge pro Nutzer: profil, faecher, stunden, pruefungen, noten
create table if not exists public.eintraege (
  user_id    uuid not null default auth.uid() references auth.users(id) on delete cascade,
  key        text not null check (key in ('profil','faecher','stunden','pruefungen','noten','aufgaben')),
  value      jsonb not null,
  updated_at timestamptz not null default now(),
  primary key (user_id, key),
  constraint eintraege_groesse check (octet_length(value::text) < 1000000)
);

-- 2) Material (Notizen, Verweise auf Fotos/PDFs)
create table if not exists public.material (
  user_id    uuid not null default auth.uid() references auth.users(id) on delete cascade,
  id         text not null,
  data       jsonb not null,
  created_at timestamptz not null default now(),
  primary key (user_id, id),
  constraint material_groesse check (octet_length(data::text) < 600000)
);

-- 3) Zeilenschutz: jedes Konto sieht und ändert nur seine eigenen Zeilen
alter table public.eintraege enable row level security;
alter table public.material  enable row level security;

drop policy if exists "eigene eintraege" on public.eintraege;
create policy "eigene eintraege" on public.eintraege for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

drop policy if exists "eigenes material" on public.material;
create policy "eigenes material" on public.material for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

revoke all on public.eintraege, public.material from anon;
grant select, insert, update, delete on public.eintraege, public.material to authenticated;

-- 4) Privater Dateispeicher für Fotos und PDFs (max. 20 MB, nur JPEG und PDF)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('material', 'material', false, 20971520, array['image/jpeg','application/pdf'])
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "material lesen"   on storage.objects;
drop policy if exists "material anlegen" on storage.objects;
drop policy if exists "material ändern"  on storage.objects;
drop policy if exists "material löschen" on storage.objects;
create policy "material lesen"   on storage.objects for select to authenticated using (bucket_id = 'material' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "material anlegen" on storage.objects for insert to authenticated with check (bucket_id = 'material' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "material ändern"  on storage.objects for update to authenticated using (bucket_id = 'material' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "material löschen" on storage.objects for delete to authenticated using (bucket_id = 'material' and (storage.foldername(name))[1] = (select auth.uid())::text);

-- 5) Konto selbst löschen (Recht auf Löschung). Dateien löscht die App vorher über die Storage-API.
create or replace function public.delete_my_account()
returns void language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'nicht angemeldet'; end if;
  delete from auth.users where id = auth.uid();
end; $$;
revoke all on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;
