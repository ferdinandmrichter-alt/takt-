// Gemeinsame Test-Bausteine: lokaler Modus mit Seed, nie echte Supabase.
const base = require('@playwright/test');
const { expect } = base;

const iso = (tage) => {
  const t = new Date();
  t.setDate(t.getDate() + tage);
  return t.toISOString().slice(0, 10);
};

/** Grundzustand wie in qa/scan.js: eingerichtet, Intro aus, drei Fächer. */
function seedBasis() {
  return {
    profil: { setupDone: true, introAus: true, ab16: true, klasse: 10, notensystem: 'noten_1_6', schule: { name: 'Testschule', ort: 'Teststadt', land: 'Bayern' } },
    faecher: [
      { id: 'f1', name: 'Mathe', farbe: '#5db2f7' },
      { id: 'f2', name: 'Deutsch', farbe: '#61cb7c' },
      { id: 'f3', name: 'Englisch', farbe: '#31c8c9' },
    ],
    stunden: [1, 2, 3, 4, 5].flatMap((t) => [
      { id: 's' + t + 'a', fachId: 'f1', tag: t, beginn: '08:00', ende: '08:45', raum: '101', woche: 'alle' },
      { id: 's' + t + 'b', fachId: 'f2', tag: t, beginn: '08:50', ende: '09:35', raum: '102', woche: 'alle' },
    ]),
    pruefungen: [{ id: 'p1', fachId: 'f1', art: 'Klassenarbeit', datum: iso(5), themen: 'Brüche' }],
    noten: [{ id: 'n1', fachId: 'f1', wert: 2, art: 'Klassenarbeit', datum: iso(-10) }],
    aufgaben: [{ id: 'a1', fachId: 'f2', text: 'Aufsatz schreiben', bis: iso(1), erledigt: false }],
    karten: [{ id: 'k1', typ: 'karte', fachId: 'f3', vorne: 'dog', hinten: 'Hund', box: 1, faellig: iso(0), erstellt: Date.now() }],
    zettel: [{ id: 'z1', typ: 'lernzettel', fachId: 'f1', titel: 'Brüche', md: '# Brüche\n- **a/b** kürzen\n| a | b |\n|---|---|\n| 1 | 2 |', erstellt: Date.now() }],
    material: [{ id: 'm1', fachId: 'f2', typ: 'text', text: 'Hefteintrag Gedichtanalyse', name: '', erstellt: Date.now() }],
  };
}

const SUPABASE = /^https?:\/\/([^/]*\.)?supabase\.(co|com|in)(\/|$)/i;
const LOKAL = /^https?:\/\/(127\.0\.0\.1|localhost)(:\d+)?\//i;

const test = base.test.extend({
  /** Zustand, der vor dem ersten Laden in localStorage landet (null = leer, Startseite). */
  seed: [seedBasis(), { option: true }],

  fehler: async ({}, use) => {
    await use([]);
  },

  page: async ({ page, seed, fehler }, use) => {
    const supabase = [];
    const extern = [];
    // Jeder Versuch, Supabase zu erreichen, wird abgebrochen und lässt den Test scheitern.
    await page.context().route(SUPABASE, (route) => {
      supabase.push(route.request().url());
      return route.abort('blockedbyclient');
    });
    // Sonst nur den lokalen Server zulassen (CSP erlaubt ohnehin nur 'self').
    await page.context().route((url) => !LOKAL.test(url.href) && !SUPABASE.test(url.href) && /^https?:/.test(url.href), (route) => {
      extern.push(route.request().url());
      return route.abort('blockedbyclient');
    });
    // config.js ohne Supabase-Zugang ausliefern: die App bleibt im lokalen Modus.
    await page.route(/\/config\.js(\?|$)/, async (route) => {
      const res = await route.fetch();
      let js = await res.text();
      js = js.replace(/supabaseUrl\s*:\s*"[^"]*"/, 'supabaseUrl: ""').replace(/supabaseKey\s*:\s*"[^"]*"/, 'supabaseKey: ""');
      if (/supabase\.co/.test(js)) throw new Error('config.js enthält nach dem Ersetzen noch eine Supabase-Adresse');
      await route.fulfill({ response: res, body: js, headers: { ...res.headers(), 'content-type': 'application/javascript' } });
    });
    if (seed) {
      await page.addInitScript((s) => {
        if (!localStorage.getItem('schulapp-v1')) {
          localStorage.setItem('takt-lokal', '1');
          localStorage.setItem('schulapp-v1', s);
        }
      }, JSON.stringify(seed));
    }
    page.on('console', (m) => { if (m.type() === 'error') fehler.push('console: ' + m.text()); });
    page.on('pageerror', (e) => fehler.push('pageerror: ' + e.message));
    page.on('dialog', (d) => { fehler.push('dialog: ' + d.type() + ' ' + d.message()); d.dismiss().catch(() => {}); });

    await use(page);

    expect(supabase, 'Anfragen an Supabase').toEqual([]);
    expect(extern, 'Anfragen an fremde Server').toEqual([]);
  },
});

/** Ansicht per Hash öffnen und warten, bis die App sie gerendert hat. */
async function oeffne(page, hash, erwartet) {
  await page.goto('/#' + hash);
  await expect(page.locator('#view')).toHaveAttribute('data-v', erwartet || hash);
}

/** Gespeicherter Zustand aus localStorage. */
const gespeichert = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('schulapp-v1') || 'null'));

module.exports = { test, expect, seedBasis, oeffne, gespeichert, iso };
