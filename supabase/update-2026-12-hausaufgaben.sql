-- Update Dezember 2026: Hausaufgaben speichern erlauben.
-- Einmal im Supabase SQL Editor ausführen.
alter table public.eintraege drop constraint if exists eintraege_key_check;
alter table public.eintraege add constraint eintraege_key_check
  check (key in ('profil','faecher','stunden','pruefungen','noten','aufgaben'));
