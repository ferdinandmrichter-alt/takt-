/* Takt – Einstellungen. Nur diese Datei musst du anpassen. */
window.TAKT_CONFIG = {
  /* Aus Supabase: Project Settings > API > Project URL und "anon public" Key.
     Der anon-Key ist öffentlich gedacht; die Schutzregeln in supabase/schema.sql sichern die Daten. */
  supabaseUrl: "https://twuoknbumutjsoewfato.supabase.co",
  supabaseKey: "sb_publishable_yjiMAtdQJWwVCiN-8ZL_rg_xoPK0GJ9",

  /* true = privat: keine Registrierung, Konten legst nur du in Supabase an (Authentication > Users > Add user).
     Zusätzlich in Supabase "Allow new users to sign up" ausschalten. false = jeder kann sich registrieren. */
  nurEinladung: true,
  /* Die Registrierung geht erst auf, wenn nurEinladung false ist UND name, anschrift und email unten ausgefüllt sind. */

  /* true = Registrieren nur mit Einladungscode. Codes erzeugst du in Takt unter Einstellungen > Freunde einladen.
     Die Datenbank lehnt jedes neue Konto ohne gültigen Code ab (supabase/update-2026-12-einladungen.sql). */
  einladungen: true,

  /* Angaben für Datenschutz (und Impressum, falls die Seite öffentlich wird) */
  betreiber: {
    name: "",
    anschrift: "",
    email: ""
  },
  /* Wer die Bestätigungs-Mails verschickt, falls ein eigener Mail-Dienst in Supabase eingetragen ist, z. B. "Brevo (Sendinblue GmbH, Berlin)" */
  mailversand: "",
  hoster: "GitHub Pages (GitHub Inc., USA)",
  stand: "Dezember 2026"
};
