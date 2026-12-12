# Takt – Schulplaner

Takt ist ein kostenloser Schulplaner für Schüler in Deutschland: Stundenplan, Prüfungen mit Countdown, Noten mit Schnitt und Material von der Tafel. Jeder Nutzer hat ein eigenes Konto (E-Mail und Passwort), die Daten liegen in Supabase in Frankfurt.

## Aufbau

- `index.html` – die ganze App (eine Seite, keine Build-Schritte)
- `config.js` – Supabase-Zugang und Angaben für Impressum/Datenschutz
- `supabase/schema.sql` – Tabellen, Schutzregeln (Row Level Security), privater Dateispeicher, Konto-Löschung
- `vendor/supabase.js` – supabase-js 2.119.2, lokal ausgeliefert (keine Anfragen an fremde CDNs)
- `fonts/` – Instrument Sans und Schibsted Grotesk (SIL Open Font License), lokal statt Google Fonts

## Einrichten

1. Supabase-Projekt anlegen, Region **Frankfurt (eu-central-1)**.
2. Im SQL Editor `supabase/schema.sql` komplett ausführen.
3. Authentication > URL Configuration: Site URL = Adresse der Website (z. B. `https://<name>.github.io/takt/`), dieselbe Adresse bei Redirect URLs eintragen.
4. Project Settings > API: Project URL und `anon public` Key in `config.js` eintragen. Betreiber-Angaben ergänzen.
5. GitHub Pages: Settings > Pages > Deploy from branch `main`, Ordner `/`.

## Freunde einladen (Registrierung mit Code)

1. Im SQL Editor `supabase/update-2026-12-einladungen.sql` ausführen und unten die eigene E-Mail als Betreiber eintragen.
2. Authentication > Sign In / Providers: „Allow new users to sign up“ an, „Confirm email“ aus, Anonymous Sign-Ins aus, Passwort mindestens 8 Zeichen.
3. In Takt unter Einstellungen > Freunde einladen einen Code erzeugen und den Text samt Link verschicken.

Die Datenbank lehnt jedes neue Konto ohne gültigen, unbenutzten Code ab (Trigger auf `auth.users`), auch bei direkten API-Aufrufen und bei „Add user“ im Dashboard. Codes haben 8 Zeichen (31^8 Möglichkeiten), gelten 7 Tage und einmal; Supabase begrenzt Registrierungsversuche pro IP.

Ohne Supabase-Angaben läuft Takt im Modus „nur dieses Gerät“.

## Datenschutz

- Jede Tabelle und der Dateispeicher erlauben nur Zugriff auf die eigenen Zeilen (`auth.uid() = user_id`).
- Kein Tracking, keine Cookies von Dritten, Schriften und Skripte kommen von der eigenen Domain.
- Fotos werden im Browser neu gezeichnet, dabei fallen EXIF-Daten wie der Aufnahmeort weg.
- „Konto löschen“ entfernt Dateien, Einträge und das Konto selbst.

## Prüfung → Karteikarten oder Lernzettel

Beim Anlegen einer Prüfung kann man Material anhängen (Fotos, PDFs, Text) oder vorhandenes Material des Fachs auswählen. Danach erzeugt Takt einen Prompt für Claude (Karteikarten im Format `Frage | Antwort` oder einen Lernzettel in Markdown). Takt selbst schickt nichts an Claude: der Prompt wird kopiert oder per `claude.ai/new?q=` geöffnet (nur bis 12.000 Zeichen). Material wird auf 30.000 Zeichen begrenzt (höchstens 12.000 pro Datei), Kürzungen werden angezeigt.

Daten: keine Schemaänderung. Lernzettel sind Zeilen in `material` mit `data.typ = "lernzettel"` (Felder `titel`, `md`, `fachId`, `pruefungId`), Karten bekommen optional `pruefungId`, Prüfungen optional `matIds` (ausgewähltes Material) und `minuten` (Lernzeit pro Tag).
