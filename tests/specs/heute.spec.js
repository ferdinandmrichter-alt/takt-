const { test, expect, oeffne, gespeichert, seedBasis, iso } = require('../fixtures');

// „Heute dran“ auf Morgen und Bereitschaft je Prüfung.
const vorTagen = (n) => Date.now() - n * 864e5;

function seedBereit() {
  const s = seedBasis();
  s.faecher.push({ id: 'f4', name: 'Bio', farbe: '#31c8c9' });
  s.pruefungen = [
    { id: 'p1', fachId: 'f1', art: 'Klassenarbeit', datum: iso(5), themen: 'Brüche', minuten: 20, erstellt: vorTagen(4) },
    { id: 'p2', fachId: 'f2', art: 'Test', datum: iso(3), themen: 'Gedichte' },
    { id: 'p4', fachId: 'f4', art: 'Test', datum: iso(8), themen: 'Zellen' },
  ];
  s.karten.push(
    { id: 'k2', typ: 'karte', fachId: 'f1', pruefungId: 'p1', vorne: '1/2+1/4', hinten: '3/4', box: 5, faellig: iso(10), erstellt: 1 },
    { id: 'k3', typ: 'karte', fachId: 'f1', pruefungId: 'p1', vorne: '1/3+1/3', hinten: '2/3', box: 3, faellig: iso(2), erstellt: 1 },
  );
  s.profil.lern = [
    { d: iso(0), m: 30, f: 'f1' },
    { d: iso(-2), m: 60, f: 'f1' },
    { d: iso(-10), m: 100, f: 'f1' }, // vor Anlage der Prüfung: zählt nicht
    { d: iso(0), m: 40, f: 'f2' },
  ];
  return s;
}

test.describe('Bereitschaft', () => {
  test.use({ seed: seedBereit() });
  test.afterEach(async ({ fehler }) => expect(fehler, 'Konsolenfehler').toEqual([]));

  test('Berechnung aus Karten, Lernzeit und Lernzettel', async ({ page }) => {
    await oeffne(page, 'pruefungen');
    // Die App-Funktionen sind nicht global: Ergebnis über die Oberfläche prüfen.
    const proz = (id) => page.locator(`#view .row[data-open-pruefung="${id}"] .bbmini`);
    // p1: Karten (Box 5 + Box 3) = 0,75 → 30; Lernzeit 90 von 9×20=180 Min. → 20; Lernzettel im Fach → 20
    await expect(proz('p1')).toContainText('70\u00a0% bereit');
    // p2: keine Karten, 40 von 14×20=280 Min. Lernzeit, nur Material → 5,7 + 10
    await expect(proz('p2')).toContainText('16\u00a0% bereit');
    // p4: gar nichts da → ehrlich 0 %
    await expect(proz('p4')).toContainText('0\u00a0% bereit');
    await page.locator('#view .row[data-open-pruefung="p1"]').click();
    const teile = page.locator('#sheet .bbteil');
    await expect(teile.nth(0)).toContainText('2 Karten, 75 % sicher');
    await expect(teile.nth(1)).toContainText('90 von 180 Min.');
    await expect(teile.nth(2)).toContainText('1 Lernzettel');
    await page.locator('#sheet [data-close]').first().click();
    await page.locator('#view .row[data-open-pruefung="p2"]').click();
    await expect(page.locator('#sheet .bbteil').nth(1)).toContainText('40 von 280 Min.');
    await expect(page.locator('#sheet .bbteil').nth(2)).toContainText('Material da');
    await expect(page.locator('#sheet .bbgo')).toContainText('Karten mit Claude erstellen');
  });

  test('Liste zeigt Balken, Detail zeigt Ring und nächsten Schritt', async ({ page }) => {
    await oeffne(page, 'pruefungen');
    const zeile = page.locator('#view .row[data-open-pruefung="p1"]');
    await expect(zeile.locator('.bbmini')).toContainText('70\u00a0% bereit');
    await expect(page.locator('#view .row[data-open-pruefung="p4"] .bbmini')).toContainText('0\u00a0% bereit');
    await zeile.click();
    const sh = page.locator('#sheet');
    await expect(sh.locator('.bbsec [role="img"]')).toHaveAttribute('aria-label', 'Bereitschaft 70 Prozent');
    await expect(sh.locator('.bbteil')).toHaveCount(3);
    await expect(sh.locator('.bbgo')).toContainText('Min. lernen');
    // nächster Schritt öffnet den Lern-Timer mit dem Fach
    await sh.locator('.bbgo').click();
    await expect(page.locator('#view')).toHaveAttribute('data-v', 'lernen');
    await expect(page.locator('#view .chip.on[data-tfach="f1"]')).toBeVisible();
  });

  test('Detail ohne Daten: Karten mit Claude erstellen', async ({ page }) => {
    await oeffne(page, 'pruefungen');
    await page.locator('#view .row[data-open-pruefung="p4"]').click();
    await page.locator('#sheet .bbgo').click();
    await expect(page.locator('#sheetTitle')).toContainText(/Karte/i);
  });
});

test.describe('Heute dran', () => {
  test.afterEach(async ({ fehler }) => expect(fehler, 'Konsolenfehler').toEqual([]));

  test('Punkte, abhaken und Abfrage', async ({ page }) => {
    await oeffne(page, 'morgen');
    const h = page.locator('#heute');
    await expect(h.locator('h2')).toHaveText('Heute dran');
    const pkt = h.locator('.hpkt');
    await expect(pkt).toHaveCount(3);
    await expect(pkt.nth(0)).toContainText('1 Karte wiederholen');
    await expect(pkt.nth(1)).toContainText('25 Min. Mathe lernen');
    await expect(pkt.nth(2)).toContainText('Aufsatz schreiben');
    await expect(h).toContainText('0 von 3 erledigt');
    // Die alte Liste „Heute lernen“ ist in „Heute dran“ aufgegangen
    await expect(page.locator('#view h2', { hasText: 'Heute lernen' })).toHaveCount(0);

    // Aufgabe abhaken
    await pkt.nth(2).click();
    await expect(page.locator('#heute .hpkt.ok')).toContainText('Aufsatz schreiben');
    await expect(page.locator('#heute')).toContainText('1 von 3 erledigt');
    expect((await gespeichert(page)).aufgaben[0].erledigt).toBe(true);

    // Karten: öffnet die Abfrage, danach abgehakt
    await page.locator('#heute .hpkt').nth(0).click();
    await page.locator('#flip').click();
    await page.locator('#qact [data-note="3"]').click();
    await page.locator('#sheet [data-close]').last().click();
    await expect(page.locator('#heute .hpkt').nth(0)).toContainText('Karten wiederholt');
    await expect(page.locator('#heute')).toContainText('2 von 3 erledigt');
  });

  test('Lernblock öffnet den Timer mit dem Fach', async ({ page }) => {
    await oeffne(page, 'morgen');
    await page.locator('#heute .hpkt', { hasText: 'Mathe lernen' }).click();
    await expect(page.locator('#view')).toHaveAttribute('data-v', 'lernen');
    await expect(page.locator('#view .chip.on[data-tfach="f1"]')).toBeVisible();
    await expect(page.locator('#view .chip.on[data-tdauer="25"]')).toBeVisible();
  });

  test.describe('alles erledigt', () => {
    const s = seedBasis();
    s.karten = [];
    s.aufgaben[0].erledigt = true;
    s.aufgaben[0].bis = iso(0);
    s.profil.lern = [{ d: iso(0), m: 30, f: 'f1' }];
    test.use({ seed: s });
    test('zeigt Erfolg', async ({ page }) => {
      await oeffne(page, 'morgen');
      await expect(page.locator('#heute')).toHaveClass(/alle/);
      await expect(page.locator('#heute')).toContainText('Alles erledigt');
      await expect(page.locator('#heute .hpkt.ok')).toHaveCount(2);
    });
  });

  test.describe('nichts steht an', () => {
    const s = seedBasis();
    s.karten = [];
    s.aufgaben = [];
    s.pruefungen = [];
    test.use({ seed: s });
    test('ruhiger Text statt leerer Karte', async ({ page }) => {
      await oeffne(page, 'morgen');
      await expect(page.locator('.heute-ruhig')).toContainText('Heute steht nichts an');
      await expect(page.locator('section.heute')).toHaveCount(0);
    });
  });
});
