-- Update Dezember 2026: Registrierung nur mit Einladungscode.
-- Einmal komplett im Supabase SQL Editor ausführen. Danach darf "Allow new users to sign up" an sein:
-- Ein neues Konto entsteht nur, wenn bei der Registrierung ein gültiger, unbenutzter Code mitkommt.
-- Das prüft die Datenbank selbst (Trigger auf auth.users), also auch bei direkten API-Aufrufen.
-- Achtung: Das gilt auch für "Add user" im Dashboard. Neue Konten also immer über einen Code anlegen.

-- 1) Wer Codes erzeugen darf (Betreiber). Eintragen siehe ganz unten.
create table if not exists public.betreiber (
  user_id uuid primary key references auth.users(id) on delete cascade
);
alter table public.betreiber enable row level security;
revoke all on public.betreiber from anon, authenticated;

create or replace function public.ist_betreiber()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.betreiber where user_id = (select auth.uid()));
$$;
revoke all on function public.ist_betreiber() from public, anon;
grant execute on function public.ist_betreiber() to authenticated;

-- 2) Einladungscodes: 8 Zeichen, einmal verwendbar, 7 Tage gültig
create table if not exists public.einladungen (
  code          text primary key check (code ~ '^[A-Z2-9]{8}$'),
  erstellt_von  uuid not null references auth.users(id) on delete cascade,
  erstellt_am   timestamptz not null default now(),
  gueltig_bis   timestamptz not null default now() + interval '7 days',
  notiz         text check (char_length(notiz) <= 40),
  benutzt_am    timestamptz,
  benutzt_von   uuid,
  benutzt_email text,
  widerrufen_am timestamptz
);
alter table public.einladungen enable row level security;

-- Lesen nur die eigenen Codes, und nur als Betreiber. Schreiben nur über die Funktionen unten.
drop policy if exists "eigene einladungen lesen" on public.einladungen;
create policy "eigene einladungen lesen" on public.einladungen for select to authenticated
  using ((select auth.uid()) = erstellt_von and (select public.ist_betreiber()));
revoke all on public.einladungen from anon, authenticated;
grant select on public.einladungen to authenticated;

-- 3) Code erzeugen: zufällig aus 31 Zeichen ohne Verwechsler (kein 0/O, 1/I/L),
--    31^8 ≈ 850 Milliarden Möglichkeiten. Höchstens 20 offene Codes gleichzeitig.
create or replace function public.einladung_erzeugen(p_notiz text default null)
returns public.einladungen language plpgsql volatile security definer set search_path = '' as $$
declare
  abc constant text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  b bytea; c text; r public.einladungen; i int;
begin
  if not public.ist_betreiber() then raise exception 'Nur der Betreiber kann Einladungen erzeugen' using errcode = '42501'; end if;
  if (select count(*) from public.einladungen
      where erstellt_von = auth.uid() and benutzt_am is null and widerrufen_am is null and gueltig_bis > now()) >= 20 then
    raise exception 'Zu viele offene Einladungen' using errcode = 'P0001';
  end if;
  loop
    b := extensions.gen_random_bytes(8); c := '';
    for i in 0..7 loop
      -- 248 = 8*31: Werte darüber verwerfen, damit jedes Zeichen gleich wahrscheinlich ist
      while get_byte(b, i) >= 248 loop b := set_byte(b, i, get_byte(extensions.gen_random_bytes(1), 0)); end loop;
      c := c || substr(abc, get_byte(b, i) % 31 + 1, 1);
    end loop;
    begin
      insert into public.einladungen (code, erstellt_von, notiz)
      values (c, auth.uid(), nullif(left(trim(coalesce(p_notiz, '')), 40), ''))
      returning * into r;
      return r;
    exception when unique_violation then -- extrem selten: neu würfeln
    end;
  end loop;
end; $$;
revoke all on function public.einladung_erzeugen(text) from public, anon;
grant execute on function public.einladung_erzeugen(text) to authenticated;

-- 4) Code widerrufen (nur eigene, nur unbenutzte)
create or replace function public.einladung_widerrufen(p_code text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.ist_betreiber() then raise exception 'Nur der Betreiber' using errcode = '42501'; end if;
  update public.einladungen set widerrufen_am = now()
   where code = p_code and erstellt_von = auth.uid() and benutzt_am is null and widerrufen_am is null;
end; $$;
revoke all on function public.einladung_widerrufen(text) from public, anon;
grant execute on function public.einladung_widerrufen(text) to authenticated;

-- 5) Türsteher: Jedes neue Konto braucht einen gültigen Code in user_metadata.einladung.
--    Ohne Code, mit falschem, benutztem, widerrufenem oder abgelaufenem Code bricht die Anmeldung ab.
--    Der Code wird im selben Schritt als benutzt markiert (Zeilensperre, daher nicht doppelt nutzbar).
create or replace function public.einladung_pruefen()
returns trigger language plpgsql security definer set search_path = '' as $$
declare c text; r public.einladungen;
begin
  c := upper(regexp_replace(coalesce(new.raw_user_meta_data->>'einladung', ''), '[^A-Za-z0-9]', '', 'g'));
  if c !~ '^[A-Z2-9]{8}$' then raise exception 'TAKT_EINLADUNG_UNGUELTIG'; end if;
  select * into r from public.einladungen where code = c for update;
  if not found or r.benutzt_am is not null or r.widerrufen_am is not null or r.gueltig_bis <= now() then
    raise exception 'TAKT_EINLADUNG_UNGUELTIG';
  end if;
  update public.einladungen set benutzt_am = now(), benutzt_von = new.id, benutzt_email = new.email where code = c;
  new.raw_user_meta_data := coalesce(new.raw_user_meta_data, '{}'::jsonb) - 'einladung';
  return new;
end; $$;
revoke all on function public.einladung_pruefen() from public, anon, authenticated;

drop trigger if exists takt_einladung_pruefen on auth.users;
create trigger takt_einladung_pruefen before insert on auth.users
  for each row execute function public.einladung_pruefen();

-- 6) Konto gelöscht: Vermerk, wer einen Code benutzt hat, ebenfalls löschen (Datensparsamkeit)
create or replace function public.einladung_vermerk_loeschen()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  update public.einladungen set benutzt_von = null, benutzt_email = null where benutzt_von = old.id;
  return old;
end; $$;
revoke all on function public.einladung_vermerk_loeschen() from public, anon, authenticated;
drop trigger if exists takt_einladung_vermerk_loeschen on auth.users;
create trigger takt_einladung_vermerk_loeschen after delete on auth.users
  for each row execute function public.einladung_vermerk_loeschen();

-- 7) Betreiber eintragen: E-Mail deines eigenen Kontos einsetzen und diese Zeile ausführen.
-- insert into public.betreiber (user_id) select id from auth.users where email = 'DEINE@EMAIL.de' on conflict do nothing;
