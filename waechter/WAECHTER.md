# Takt-Wächter

Der Wächter passt auf die Live-Seite https://ferdinandmrichter-alt.github.io/takt-/ auf und lässt Probleme selbst reparieren.

## Was geprüft wird
Prüfskript `waechter/pruefen.cjs` im Repo (ferdinandmrichter-alt/takt-):
- Startseite und wichtige Dateien laden (config.js, supabase.js, Schriften, Icon, Manifest)
- config.js ist gültig, Supabase-Adresse und -Schlüssel sind eingetragen
- Supabase antwortet (Anmeldedienst und Datenbank); passt "Registrierung erlaubt" in config.js zu Supabase
- Anmeldeseite (#konto) zeigt ein Passwortfeld
- Datenschutz ist verlinkt und nicht leer; Impressum ebenso, sobald Betreiber eingetragen ist (bei öffentlicher Seite Pflicht)
- keine Fehler in der Browser-Konsole, keine fehlenden Dateien
- jeweils in Computer- und Handy-Größe

## Wie oft
- Alle 3 Stunden: GitHub Action "Wächter". Bei Problemen öffnet sie das Issue "Wächter: Seite gestört" (GitHub schickt Ferdinand eine Mail), ist alles wieder gut, schließt sie es.
- Täglich kurz vor 6 Uhr (deutsche Zeit): Claude-Wächter (geplante Aufgabe "Takt-Wächter"). Jeder Lauf startet einen eigenen Thread im Projekt "Webside". Er prüft selbst, liest das Issue und kümmert sich um Reparaturen.

## Regeln
1. Pro Problem ein eigener Helfer. Der Helfer untersucht die Ursache und öffnet einen kleinen, gezielten Pull Request, Titel beginnt mit "Wächter:", Titel und Beschreibung auf Deutsch.
2. Helfer ändern nie direkt main, immer über einen eigenen Branch und PR.
3. Keine Duplikate: Vorher wird geschaut, ob es zum Problem schon einen offenen PR oder ein offenes Issue mit "Wächter:" gibt. Dann wird nur dort ergänzt.
4. Nicht selbst mergen, sondern Ferdinand melden: alles an Login/Anmeldung, Datenbank-Regeln (RLS, supabase/*.sql), Datenschutz/Impressum-Texte, config.js, und alles, was Einstellungen in Supabase braucht.
5. Selbst mergen darf der Wächter nur reine Optik- oder Fehlerkorrekturen ohne Datenrisiko, und nur wenn das Prüfskript mit der Änderung (lokal) fehlerfrei läuft. Höchstens ein Auto-Merge pro Tag.
6. Ist alles in Ordnung, meldet sich der Wächter nicht.
7. Dinge, die nur Ferdinand kann (Supabase-Einstellungen, Betreiber-Angaben, pausiertes Supabase-Projekt), meldet der Wächter mit einer kurzen Anleitung statt einem PR.

## Hinweise
- Die Cloud-Umgebung darf dafür ferdinandmrichter-alt.github.io und twuoknbumutjsoewfato.supabase.co erreichen (am 12.12.2026 freigegeben).
- Abschalten: in Claude unter geplante Aufgaben "Takt-Wächter" pausieren, und auf GitHub unter Actions > Wächter > "Disable workflow".
