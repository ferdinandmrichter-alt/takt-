const { test, expect, oeffne, gespeichert } = require('../fixtures');

// Die ersten Minuten: leere Zustände mit Knopf, Einrichtung, Erste Schritte und Wochenrückblick.

/** Eingerichtet, zwei Fächer, sonst nichts. */
function seedLeer() {
  return {
    profil: { setupDone: true, introAus: true, ab16: true, klasse: 8, notensystem: 'noten_1_6' },
    faecher: [
      { id: 'f1', name: 'Mathe', farbe: '#5db2f7' },
      { id: 'f2', name: 'Deutsch', farbe: '#61cb7c' },
    ],
    stunden: [], pruefungen: [], noten: [], aufgaben: [], karten: [], zettel: [], material: [],
  };
}

test.afterEach(async ({ fehler }) => expect(fehler, 'Konsolenfehler').toEqual([]));

test.describe('Leere Zustände', () => {
  test.use({ seed: seedLeer() });

  const FAELLE = [
    ['pruefungen', 'pruefung', 'Erste Prüfung eintragen', 'Neue Prüfung'],
    ['aufgaben', 'aufgabe', 'Erste Hausaufgabe eintragen', 'Neue Hausaufgabe'],
    ['plan', 'stunde', 'Erste Stunde eintragen', 'Neue Stunde'],
    ['noten', 'note', 'Erste Note eintragen', 'Note eintragen'],
    ['lernen', 'karte', 'Erste Karten anlegen', 'Neue Karte'],
  ];
  for (const [ansicht, leer, knopf, titel] of FAELLE) {
    test(`#${ansicht}: Text und Knopf „${knopf}“ öffnet „${titel}“`, async ({ page }) => {
      await oeffne(page, ansicht);
      const b = page.locator(`#view [data-leer="${leer}"]`);
      await expect(b).toHaveText(knopf);
      await expect(page.locator('#view .empty, #view .lead').first()).not.toBeEmpty();
      await b.click();
      await expect(page.locator('#sheetTitle')).toHaveText(titel);
    });
  }

  test('#morgen: Erste Schritte führen zum nächsten Schritt und lassen sich ausblenden', async ({ page }) => {
    await oeffne(page, 'morgen');
    const es = page.locator('#einstieg');
    await expect(es).toContainText('1 von 5 erledigt');
    await expect(es).toContainText('Als Nächstes: Stundenplan eintragen');
    await es.locator('[data-einstieg="pruefung"]').click();
    await expect(page.locator('#sheetTitle')).toHaveText('Neue Prüfung');
    await page.locator('#sheet [data-close]').first().click();
    // leere Bereiche auf Morgen haben ebenfalls einen Knopf
    await page.locator('#view .pan [data-leer="aufgabe"]').click();
    await expect(page.locator('#sheetTitle')).toHaveText('Neue Hausaufgabe');
    await page.locator('#at').fill('S. 12 Nr. 4');
    await page.locator('#aSave').click();
    await expect(es).toContainText('2 von 5 erledigt');
    await es.locator('[data-einstieg="plan"]').click();
    await expect(page.locator('#view')).toHaveAttribute('data-v', 'plan');
    await oeffne(page, 'morgen');
    await page.locator('#einstieg [data-einstiegaus]').click();
    await expect(page.locator('#einstieg')).toHaveCount(0);
    expect((await gespeichert(page)).profil.einstiegAus).toBe(true);
    await page.reload();
    await expect(page.locator('#view')).toHaveAttribute('data-v', 'morgen');
    await expect(page.locator('#einstieg')).toHaveCount(0);
  });

  test('Stundenplan: „Speichern und nächste“ schließt an und wählt das nächste Fach', async ({ page }) => {
    await oeffne(page, 'plan');
    await page.locator('#neueStunde').click();
    await expect(page.locator('#sf')).toBeFocused();
    await page.locator('#sSaveNext').click();
    await expect(page.locator('#sheetTitle')).toHaveText('Neue Stunde');
    await expect(page.locator('#sf')).toHaveValue('f2');
    await expect(page.locator('#sb')).toHaveValue('08:50');
    await page.locator('#sSave').click();
    const s = await gespeichert(page);
    expect(s.stunden.map((x) => [x.fachId, x.beginn])).toEqual([['f1', '08:00'], ['f2', '08:50']]);
  });
});

test.describe('Fächer antippen', () => {
  test.use({ seed: { ...seedLeer(), faecher: [] } });

  test('Seite bleibt stehen, Fokus geht weiter, danach Weiter zum Stundenplan', async ({ page }) => {
    await oeffne(page, 'faecher');
    await expect(page.locator('#view .empty')).toContainText('Noch keine Fächer');
    await page.locator('[data-quick="Mathe"]').click();
    await expect(page.locator('[data-quick="Deutsch"]')).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(page.locator('[data-quick="Englisch"]')).toBeFocused();
    expect((await gespeichert(page)).faecher.map((f) => f.name)).toEqual(['Mathe', 'Deutsch']);
    await page.locator('#view [data-leer="plan"]').click();
    await expect(page.locator('#view')).toHaveAttribute('data-v', 'plan');
  });
});

test.describe('Einrichtung', () => {
  test.use({ seed: { profil: {}, faecher: [], stunden: [], pruefungen: [], noten: [], aufgaben: [] } });

  test('nur das Alter ist Pflicht, Fehler setzt den Fokus, Schule ist freiwillig', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('#view')).toHaveAttribute('data-v', 'setup');
    await page.locator('#setupGo').click();
    await expect(page.locator('#setupErr')).toHaveText(/16 oder älter/);
    await expect(page.locator('#age [data-age="1"]')).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(page.locator('#age [data-age="1"]')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('#setupErr')).toBeHidden();
    await page.locator('#sl').selectOption('Bayern');
    await page.locator('#setupGo').click();
    await expect(page.locator('#view')).toHaveAttribute('data-v', 'faecher');
    const p = (await gespeichert(page)).profil;
    expect(p.setupDone).toBe(true);
    expect(p.schule).toBeNull();
    expect(p.land).toBe('Bayern');
  });

  test('eigene Schule mit Enter übernehmen', async ({ page }) => {
    await page.goto('/#setup');
    await page.locator('#age [data-age="0"]').click();
    await page.locator('#manuell').click();
    await expect(page.locator('#mn')).toBeFocused();
    await page.locator('#mn').fill('Schule am See');
    await page.keyboard.press('Enter');
    await expect(page.locator('#schulWahl')).toContainText('Schule am See');
    await page.locator('#setupGo').click();
    await expect(page.locator('#setupErr')).toHaveText(/Elternteil/);
    await expect(page.locator('#eltern')).toBeFocused();
  });
});

// Feste Uhr: Woche 50 geht von Mo 7.12. bis So 13.12.2026.
const SONNTAG = new Date('2026-12-13T18:00:00+01:00');
const MONTAG = new Date('2026-12-14T07:30:00+01:00');
const SAMSTAG = new Date('2026-12-12T10:00:00+01:00');

function seedWoche(extra = {}) {
  const s = seedLeer();
  s.stunden = [{ id: 's1', fachId: 'f1', tag: 1, beginn: '08:00', ende: '08:45', woche: 'alle' }];
  s.karten = [{ id: 'k1', typ: 'karte', fachId: 'f1', vorne: 'a', hinten: 'b', box: 2, faellig: '2026-12-20', erstellt: 1 }];
  Object.assign(s.profil, {
    lern: [
      { d: '2026-12-01', m: 30, f: 'f1' }, // Vorwoche
      { d: '2026-12-08', m: 25, f: 'f1' },
      { d: '2026-12-10', m: 20, f: 'f2' },
    ],
    zaehl: { karten: 17 },
    wochen: { '2026-W49': 2, '2026-W50': 5 },
    abzeichen: { spur: '2026-12-01', serie3: '2026-12-10' },
  }, extra);
  s.aufgaben = [
    { id: 'a1', fachId: 'f1', text: 'Nr. 3', bis: '2026-12-09', erledigt: true, erledigtAm: '2026-12-09' },
    { id: 'a2', fachId: 'f1', text: 'Alt', bis: '2026-12-02', erledigt: true, erledigtAm: '2026-12-02' },
    { id: 'a3', fachId: 'f2', text: 'Offen', bis: '2026-12-15', erledigt: false },
  ];
  s.pruefungen = [
    { id: 'p1', fachId: 'f1', art: 'Test', datum: '2026-12-16', themen: 'Brüche' },
    { id: 'p2', fachId: 'f2', art: 'Klausur', datum: '2027-01-12', themen: '' },
  ];
  return s;
}

test.describe('Wochenrückblick', () => {
  test.use({ seed: seedWoche() });

  test('erscheint am Sonntag mit den Zahlen der Woche, lässt sich schließen und bleibt zu', async ({ page }) => {
    await page.clock.setFixedTime(SONNTAG);
    await oeffne(page, 'morgen');
    const rb = page.locator('#rueckblick');
    await expect(rb).toBeVisible();
    await expect(rb.locator('h2')).toContainText('Deine Woche');
    await expect(rb.locator('h2')).toContainText('KW 50');
    const zeile = (t) => rb.locator('.rbz > div', { hasText: t });
    await expect(zeile('Lernzeit')).toContainText('45');
    await expect(zeile('Lernzeit')).toContainText('Woche davor: 30 Min.');
    await expect(zeile('Karten wiederholt').locator('b')).toHaveText('12');
    await expect(zeile('Aufgabe erledigt').locator('b')).toHaveText('1');
    await expect(zeile('Neues Abzeichen')).toContainText('Drei in Folge');
    await expect(rb).toContainText('Mehr Lernzeit als in der Woche davor');
    await expect(rb.locator('[data-open-pruefung="p1"]')).toBeVisible();
    await expect(rb.locator('[data-open-pruefung="p2"]')).toHaveCount(0);
    // Alle ersten Schritte sind erledigt: keine zweite Karte oben
    await expect(page.locator('#einstieg')).toHaveCount(0);

    await rb.locator('[data-rbzu]').click();
    await expect(page.locator('#rueckblick')).toHaveCount(0);
    expect((await gespeichert(page)).profil.rueckblickZu).toBe('2026-W50');
    await page.reload();
    await expect(page.locator('#view')).toHaveAttribute('data-v', 'morgen');
    await expect(page.locator('#rueckblick')).toHaveCount(0);
  });

  test('am Montag beim ersten Öffnen: Rückblick auf die letzte Woche', async ({ page }) => {
    await page.clock.setFixedTime(MONTAG);
    await oeffne(page, 'morgen');
    const rb = page.locator('#rueckblick');
    await expect(rb.locator('h2')).toContainText('KW 50');
    // Stand der neuen Woche wird beim ersten Öffnen gemerkt
    expect((await gespeichert(page)).profil.wochen['2026-W51']).toBe(17);
    await expect(rb.locator('.rbz > div', { hasText: 'Karten wiederholt' }).locator('b')).toHaveText('12');
    await rb.locator('[data-rbzu]').click();
    await expect(page.locator('#rueckblick')).toHaveCount(0);
  });

  test('ehrlicher, ruhiger Ton in einer Woche ohne Lernzeit', async ({ page }) => {
    await page.clock.setFixedTime(SONNTAG);
    await page.addInitScript(() => {
      const s = JSON.parse(localStorage.getItem('schulapp-v1'));
      s.profil.lern = s.profil.lern.filter((e) => e.d < '2026-12-07');
      localStorage.setItem('schulapp-v1', JSON.stringify(s));
    });
    await oeffne(page, 'morgen');
    const rb = page.locator('#rueckblick');
    await expect(rb).toContainText('Diese Woche war ruhig. Das ist in Ordnung.');
    await expect(rb.locator('.rbz > div', { hasText: 'Lernzeit' }).locator('b')).toHaveText('0Min.');
  });
});

test.describe('Wochenrückblick an anderen Tagen', () => {
  test.use({ seed: seedWoche() });

  test('Montag, wenn die Woche schon geöffnet wurde: kein Rückblick', async ({ page }) => {
    await page.clock.setFixedTime(MONTAG);
    await page.addInitScript(() => {
      const s = JSON.parse(localStorage.getItem('schulapp-v1'));
      s.profil.wochen['2026-W51'] = 17;
      localStorage.setItem('schulapp-v1', JSON.stringify(s));
    });
    await oeffne(page, 'morgen');
    await expect(page.locator('#rueckblick')).toHaveCount(0);
  });

  test('Samstag: kein Rückblick', async ({ page }) => {
    await page.clock.setFixedTime(SAMSTAG);
    await oeffne(page, 'morgen');
    await expect(page.locator('#rueckblick')).toHaveCount(0);
  });

  test('Sicherung behält Wochenstände, Schließen und Erledigt-Datum', async ({ page }) => {
    await page.clock.setFixedTime(SAMSTAG);
    await oeffne(page, 'einstellungen');
    const daten = { ...seedWoche({ rueckblickZu: '2026-W49', einstiegAus: true }), app: 'takt' };
    daten.profil.wochen['kaputt'] = 3;
    await page.locator('#import').click();
    await page.locator('#im').fill(JSON.stringify(daten));
    await page.locator('#imGo').click();
    await expect(page.locator('#view')).toHaveAttribute('data-v', 'morgen');
    const p = (await gespeichert(page)).profil;
    expect(p.wochen['2026-W50']).toBe(5);
    expect(p.wochen.kaputt).toBeUndefined();
    expect(p.rueckblickZu).toBe('2026-W49');
    expect(p.einstiegAus).toBe(true);
    const a = (await gespeichert(page)).aufgaben.find((x) => x.text === 'Nr. 3');
    expect(a.erledigtAm).toBe('2026-12-09');
  });
});

// Neue Zustände ohne schwere axe-Verstöße (wie a11y.spec.js)
const AxeBuilder = require('@axe-core/playwright').default;
async function axe(page) {
  await page.waitForLoadState('networkidle');
  const r = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).disableRules(['heading-order']).analyze();
  return r.violations.filter((v) => ['serious', 'critical'].includes(v.impact)).map((v) => `${v.id} x${v.nodes.length}: ${v.nodes[0].target.join(' ')}`);
}
test.describe('Barrierefreiheit der neuen Zustände', () => {
  test.use({ seed: seedWoche() });
  test('Wochenrückblick', async ({ page }) => {
    await page.clock.setFixedTime(SONNTAG);
    await oeffne(page, 'morgen');
    await expect(page.locator('#rueckblick')).toBeVisible();
    expect(await axe(page)).toEqual([]);
  });
});
test.describe('Barrierefreiheit leer', () => {
  test.use({ seed: seedLeer() });
  for (const v of ['morgen', 'plan', 'aufgaben', 'pruefungen', 'noten', 'lernen']) {
    test(`#${v} leer`, async ({ page }) => {
      await oeffne(page, v);
      expect(await axe(page)).toEqual([]);
    });
  }
});
