# Bericht des Produktteams

Branch: `auto-verbesserungen` (nicht `main`, nichts ist live). Grenzen: keine Produktionsdaten, keine Live-Datenbank, kein Deployment, keine Zugangsdaten.

## Ausgangslage (12.12.2026)

- 99 von 99 Playwright-Tests grün (handy, computer, gross).
- App als Lernender durchgespielt: Planung (Stundenplan, Prüfungen, Noten) ist stark. Das eigentliche Lernen ist dünn: Karteikarten haben nur „Gewusst/Nochmal“, keine Tastatur, kein Bezug zum Prüfungstermin, und die App sagt nicht, wie gut man auf eine Prüfung vorbereitet ist.

## Entscheidungen

- Schwerpunkt Runde 1: Lernen wirksamer und motivierender machen (Karten, Prüfungsbereitschaft, Tagesmission, Motivation) plus bekannte Fehler.
- Kein Hell-Modus in Runde 1: Ferdinand hat das dunkle Design „Gletscher“ bewusst gewählt; ein Hell-Modus kommt höchstens als Wahl dazu.
- `sw.js` VERSION erhöht nur der Teamleiter beim Zusammenführen, damit es keine Konflikte gibt.

## Umgesetzt

### Runde 1 (12.12.2026) – Tests: 267 von 267 grün (vorher 99)

- **Karteikarten-Abfrage 2.0**: drei Bewertungen (Nochmal / Schwer / Gewusst) mit sichtbarem nächsten Termin, Tastatur (Leertaste, 1/2/3), Tipp-Modus mit toleranter Prüfung (Groß/Klein, Umlaute, Artikel, Alternativen, kleine Tippfehler), Richtung umkehren, Zusammenfassung am Ende. **Prüfungs-Kappung**: Karten einer Prüfung kommen spätestens am Vortag noch einmal. Absturz bei Karten ohne Rückseite behoben.
- **Heute dran** auf „Morgen“: bis zu 5 konkrete Punkte (fällige Karten, Lernblock für die dringendste Prüfung, Aufgaben bis zum nächsten Schultag), abhakbar, Ring „2/4“, Erfolgsmoment.
- **Prüfungsbereitschaft** in Prozent je Prüfung: 40 % Karten (Box), 40 % Lernzeit im Fach seit Anlage vs. Ziel, 20 % Lernzettel/Material. Ohne Daten 0 %. Detail mit Aufschlüsselung und Knopf für den nächsten Schritt; Balken in der Prüfungsliste.
- **Motivation** in „Lernen“: Tagesziel (10–60 Min.) mit Ring, Serie mit einem Schutztag pro Woche (Wochenende neutral), 12 eigene Abzeichen.
- **Robustheit**: 10 Fehler behoben (NaN bei fehlenden Daten, „Transition was skipped“, Abstürze bei Noten ohne Datum / Fach ohne Namen, kaputter Speicherstand, Überlauf langer Wörter), Schriften vorgeladen (erste Darstellung ca. 90 ms schneller), axe-Prüfung auch für Sheets, Randfall-Tests.
- **Beim Zusammenführen**: Fokus-Wettlauf in `sheet()` behoben (verzögerter Fokus überschrieb Eingaben), Abfrage zählt gelernte Karten für die Abzeichen, `sw.js` auf v2.

### Entscheidungen Runde 1
- Wochenende zählt nicht gegen die Serie (Schule läuft Mo–Fr); der Schutztag ist für Krankheit/Ausflug unter der Woche.
- „Nochmal“ ist ein neutraler Knopf statt Rot, damit keine Warnfarbe beim normalen Lernen erscheint.
- Bereitschaft wird nicht schöngerechnet: fehlende Teile zählen 0.

### Runde 2 (12.12.2026) – Tests: 429 von 429 grün

- **Üben**: Quiz mit vier Antworten (Ablenker aus demselben Fach, Tasten 1–4, richtig/falsch mit Farbe und Text), **Fehlerheft** (Karten mit 2× „Nochmal“, raus nach 3× „Gewusst“ in Folge), **Lernzettel → Karten** ohne KI (fette Begriffe, Tabellen, Überschrift + Absatz; Vorschau zum Abwählen/Bearbeiten, Duplikat-Schutz).
- **Erscheinungsbild als Wahl**: Dunkel (Standard, unverändert), Hell („Gletscher bei Tag“) und Wie System. Kein Aufblitzen beim Laden, Akzentfarben werden fürs helle Thema automatisch auf AA-Kontrast abgedunkelt, axe-Kontrastprüfung aller Ansichten im hellen Thema.
- **Einstieg**: Schule bei der Einrichtung freiwillig, Fokus bei Fehlern, Enter in der Schulsuche, Fächer antippen ohne Springen, „Speichern und nächste“ beim Stundenplan, Karte „Erste Schritte“ auf Morgen, jede leere Ansicht mit Knopf für den nächsten Schritt. Texte passen zur Einladungspflicht („Konto gibt es nur mit Einladung“).
- **Wochenrückblick „Deine Woche“** am Sonntag/Montag auf Morgen: Lernzeit vs. Vorwoche, Karten, Aufgaben, neue Abzeichen, Prüfungen der nächsten Woche; ruhiger Ton auch in schwachen Wochen.
- **Texte**: „Prompt“ heißt sichtbar jetzt „Auftrag“.
- Beim Zusammenführen: Stile von Quiz/Fehlerheft ans helle Thema angepasst, `sw.js` auf v3.

### Entscheidungen Runde 2
- Thema-Wahl liegt nur auf dem Gerät (wie die Akzentfarbe), nicht im Konto.
- Die Begrüßung bleibt auch im hellen Thema dunkel (bewusster Vollbild-Moment).
- Quiz geht erst nach „Weiter“ zur nächsten Frage, damit man die richtige Antwort lesen kann.
- Alter bleibt Pflicht bei der Einrichtung (Einwilligung unter 16, Art. 8 DSGVO), alles andere freiwillig.

## Als Nächstes

Siehe IDEEN.md. Kandidaten für Runde 3:
- Notenprognose sichtbarer („Was brauche ich in der nächsten Arbeit?“).
- Quiz auch in umgekehrter Richtung; Zuordnen-Spiel gegen die Uhr.
- Ferien kennen (Serie pausiert in Ferien, Wochenplan blendet sie aus).
- Fotos/PDFs, die offline angelegt wurden, später nachsenden.
- Vor dem Live-Gang: auf echtem iPhone (Safari) Hell/Dunkel, Service Worker und Tastatur prüfen; Supabase braucht keine Änderung (neue Felder liegen in vorhandenen JSON-Spalten).
