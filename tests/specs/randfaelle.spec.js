const { test, expect, oeffne, seedBasis, iso } = require('../fixtures');

// Randfälle: kaputte, fehlende und sehr lange Werte dürfen keine Ansicht kaputt machen.
// Geprüft wird: keine Fehler, kein NaN/undefined/„Invalid Date“ im sichtbaren Text, nichts läuft über.

const LANG = 'Donaudampfschifffahrtsgesellschaftskapitänsmützenabzeichenherstellungsbetriebsleiterinnenstellvertretung';
const LANGTEXT = (LANG + ' ').repeat(6) + 'Ende.';

function seedKaputt() {
  const s = seedBasis();
  s.faecher.push({ id: 'f4', name: LANG, farbe: 'kaputt' });
  s.faecher.push({ id: 'f5', name: '', farbe: '' });
  s.faecher.push({ id: 'f6' });
  s.stunden.push({ id: 'sx', fachId: 'weg', tag: 3, beginn: '', ende: 'kaputt', raum: LANG, woche: 'alle' });
  s.pruefungen.push(
    { id: 'p2', fachId: 'weg', art: '', datum: 'kaputt', themen: LANGTEXT },
    { id: 'p3', fachId: 'f4', art: LANG, datum: '', themen: '' },
    { id: 'p4', fachId: 'f5', datum: iso(3) },
    { id: 'p5', fachId: 'f1', art: 'Test', datum: '2026-99-99', themen: null },
    { id: 'p6', fachId: 'f6', art: 'Test', datum: iso(2) },
  );
  s.noten.push(
    { id: 'n2', fachId: 'weg', wert: 3, art: 'Test', datum: '' },
    { id: 'n3', fachId: 'f1', wert: 'abc', art: LANG, datum: 'kaputt', gewicht: 'x' },
    { id: 'n4', fachId: 'f4', wert: 1, datum: iso(-3), pruefungId: 'weg' },
    { id: 'n5', fachId: 'f5', wert: null },
    { id: 'n6', fachId: 'f1', wert: 4, art: 'Test' },
    { id: 'n7', fachId: 'f6', wert: '2', gewicht: 0 },
  );
  s.aufgaben.push(
    { id: 'a2', fachId: 'weg', text: '', bis: 'kaputt', erledigt: false },
    { id: 'a3', fachId: 'f4', text: LANGTEXT, erledigt: false },
    { id: 'a4', fachId: 'f1', text: 'Ohne Datum', bis: '', erledigt: true },
  );
  s.karten.push(
    { id: 'k2', typ: 'karte', fachId: 'weg', vorne: LANGTEXT, hinten: LANG, box: 'x', faellig: 'kaputt' },
    { id: 'k3', typ: 'karte', fachId: 'f4', vorne: 'frage', hinten: 'antwort', box: 9, faellig: '' },
  );
  s.zettel.push(
    { id: 'z2', typ: 'lernzettel', fachId: 'f1', titel: 'Ohne Datum', md: '# Ohne Datum' },
    { id: 'z3', typ: 'lernzettel', fachId: 'weg', pruefungId: 'weg', titel: LANG, md: LANGTEXT, erstellt: 'kaputt' },
    { id: 'z4', typ: 'lernzettel', fachId: 'f4', titel: '', md: '', erstellt: Date.now(), geaendert: 'kaputt' },
  );
  s.material.push(
    { id: 'm2', fachId: 'weg', typ: 'text', text: LANGTEXT, name: '' },
    { id: 'm3', fachId: 'f4', typ: 'pdf', text: '', name: LANG, erstellt: 'kaputt' },
  );
  s.profil.lern = [{ d: 'kaputt', m: 'x', f: 'weg' }, { d: iso(-1), m: 25, f: 'f4' }];
  return s;
}

function seedLuecken() {
  return {
    profil: { setupDone: true, introAus: true, klasse: 'x' },
    faecher: null, stunden: 'kaputt', pruefungen: [null, 5], noten: {}, aufgaben: [{ id: 'a1', text: 'Nur Text' }], karten: null, zettel: [null], material: 'x',
  };
}

function seedOhneFaecher() {
  const s = seedKaputt();
  s.faecher = [];
  return s;
}

const ANSICHTEN = ['morgen', 'plan', 'aufgaben', 'pruefungen', 'noten', 'lernen', 'faecher', 'einstellungen'];
const DETAILS = '[data-open-pruefung],[data-open-mat],[data-edit-fach],[data-fachnoten],[data-edit-note],[data-zettel],[data-edit-aufgabe],[data-editkarte],[data-edit-stunde],[data-deck]';

/** Sichtbaren Text und Überlauf prüfen. */
async function pruefe(page, fehler, wo) {
  const r = await page.evaluate((marke) => {
    const offen = document.querySelector('#sheetbg').classList.contains('open');
    const wurzeln = offen ? [document.querySelector('#sheet')] : [document.querySelector('#view'), document.querySelector('header')].filter(Boolean);
    const text = wurzeln.map((w) => w.innerText).join('\n');
    const kaputt = text.match(/.{0,30}(NaN|undefined|Invalid Date|\[object Object\]).{0,30}/g) || [];
    // Lange Wörter: jede Textstelle mit dem langen Wort muss im Fenster bleiben oder sauber abgeschnitten sein.
    const breit = document.documentElement.clientWidth;
    const raus = [];
    for (const w of wurzeln) {
      const it = document.createTreeWalker(w, NodeFilter.SHOW_TEXT);
      let n;
      while ((n = it.nextNode())) {
        if (!n.data.includes(marke)) continue;
        const rg = document.createRange();
        rg.selectNodeContents(n);
        const rechts = Math.max(0, ...[...rg.getClientRects()].map((x) => x.right));
        if (rechts <= breit + 1) continue;
        let el = n.parentElement, ok = false;
        while (el && el !== document.body) {
          const cs = getComputedStyle(el);
          if (/hidden|clip|auto|scroll/.test(cs.overflowX) && el.getBoundingClientRect().right <= breit + 1) { ok = true; break; }
          el = el.parentElement;
        }
        if (!ok) raus.push(n.parentElement.tagName + '.' + n.parentElement.className + ' rechts=' + Math.round(rechts));
      }
    }
    const de = document.documentElement, sh = document.querySelector('#sheet');
    return { kaputt, raus, scroll: de.scrollWidth, innen: de.clientWidth, shScroll: offen ? sh.scrollWidth : 0, shInnen: offen ? sh.clientWidth : 0 };
  }, LANG.slice(0, 20));
  expect(r.kaputt, `${wo}: kaputter Text`).toEqual([]);
  expect(r.raus, `${wo}: langer Text läuft über`).toEqual([]);
  expect(r.scroll, `${wo}: horizontale Scrollleiste`).toBeLessThanOrEqual(r.innen);
  expect(r.shScroll, `${wo}: Sheet scrollt seitlich`).toBeLessThanOrEqual(r.shInnen);
  expect(fehler, `${wo}: Fehler`).toEqual([]);
}

async function alleDetails(page, fehler, hash) {
  const n = await page.locator('#view').locator(DETAILS).count();
  for (let i = 0; i < n; i++) {
    const wo = await page.evaluate(([sel, i]) => {
      const el = document.querySelectorAll('#view :is(' + sel + ')')[i];
      if (!el) return null;
      const a = [...el.attributes].filter((x) => x.name.startsWith('data-')).map((x) => x.name + '=' + x.value).join(' ');
      el.click();
      return a;
    }, [DETAILS, i]);
    if (!wo) continue;
    const offen = await page.locator('#sheetbg.open').count();
    if (offen) {
      await pruefe(page, fehler, `#${hash} → ${wo}`);
      await page.keyboard.press('Escape');
      await expect(page.locator('#sheetbg')).not.toHaveClass(/open/);
    } else {
      // Manche Einträge wechseln nur die Ansicht oder den Tag: danach zurück.
      await pruefe(page, fehler, `#${hash} → ${wo}`);
      await oeffne(page, hash);
    }
  }
}

for (const [name, seed] of [['kaputte Daten', seedKaputt()], ['keine Fächer', seedOhneFaecher()], ['Listen fehlen', seedLuecken()]]) {
  test.describe(`Randfälle: ${name}`, () => {
    test.use({ seed });
    for (const hash of ANSICHTEN) {
      test(`#${hash} und alle Detailansichten`, async ({ page, fehler }) => {
        await oeffne(page, hash);
        await pruefe(page, fehler, '#' + hash);
        await alleDetails(page, fehler, hash);
      });
    }
  });
}

test.describe('Randfälle: Datumsanzeigen', () => {
  test.use({ seed: seedKaputt() });
  test('Lernzettel ohne Datum zeigt kein NaN', async ({ page, fehler }) => {
    await oeffne(page, 'lernen');
    const zeile = page.locator('[data-zettel="z2"]');
    await expect(zeile).toContainText('Ohne Datum');
    await expect(zeile).not.toContainText('NaN');
    await zeile.click();
    await expect(page.locator('#sheet')).not.toContainText('NaN');
    expect(fehler).toEqual([]);
  });
});

test.describe('View Transitions', () => {
  test('schneller Tab-Wechsel wirft keinen unbehandelten Fehler', async ({ browser }) => {
    // Eigener Kontext mit Animationen an, damit startViewTransition wirklich läuft.
    const ctx = await browser.newContext({ reducedMotion: 'no-preference', baseURL: test.info().project.use.baseURL, viewport: test.info().project.use.viewport, serviceWorkers: 'block' });
    await ctx.route(/supabase\.(co|com|in)/i, (r) => r.abort());
    await ctx.route(/\/config\.js(\?|$)/, async (r) => {
      const res = await r.fetch();
      const js = (await res.text()).replace(/supabaseUrl\s*:\s*"[^"]*"/, 'supabaseUrl: ""').replace(/supabaseKey\s*:\s*"[^"]*"/, 'supabaseKey: ""');
      await r.fulfill({ response: res, body: js });
    });
    const page = await ctx.newPage();
    const fehler = [];
    page.on('pageerror', (e) => fehler.push(e.message));
    page.on('console', (m) => { if (m.type() === 'error') fehler.push(m.text()); });
    await page.addInitScript((s) => { if (!localStorage.getItem('schulapp-v1')) { localStorage.setItem('takt-lokal', '1'); localStorage.setItem('schulapp-v1', s); } }, JSON.stringify(seedBasis()));
    await page.goto('/#morgen');
    await expect(page.locator('#view')).toHaveAttribute('data-v', 'morgen');
    await page.evaluate(async () => {
      const ziele = ['plan', 'aufgaben', 'pruefungen', 'noten', 'lernen', 'morgen', 'faecher', 'plan'];
      for (let r = 0; r < 3; r++) for (const z of ziele) { location.hash = '#' + z; await new Promise((ok) => setTimeout(ok, 5)); }
    });
    await page.waitForTimeout(800);
    await expect(page.locator('#view')).toHaveAttribute('data-v', 'plan');
    expect(fehler).toEqual([]);
    await ctx.close();
  });
});
