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

Ohne Supabase-Angaben läuft Takt im Modus „nur dieses Gerät“.

## Datenschutz

- Jede Tabelle und der Dateispeicher erlauben nur Zugriff auf die eigenen Zeilen (`auth.uid() = user_id`).
- Kein Tracking, keine Cookies von Dritten, Schriften und Skripte kommen von der eigenen Domain.
- Fotos werden im Browser neu gezeichnet, dabei fallen EXIF-Daten wie der Aufnahmeort weg.
- „Konto löschen“ entfernt Dateien, Einträge und das Konto selbst.
