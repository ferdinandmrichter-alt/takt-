const { test, expect, seedBasis, oeffne, gespeichert, iso } = require('../fixtures');

// Karteikarten-Abfrage: Tastatur, drei Bewertungen, Tipp-Modus, Richtung, Prüfungs-Kappung.

/** Datum in n Tagen, so wie die App rechnet (lokale Zeit im Browser). */
const tagIn = (page, n) => page.evaluate((n) => { const d = new Date(); d.setDate(d.getDate() + n); const z = (x) => String(x).padStart(2, '0'); return d.getFullYear() + '-' + z(d.getMonth() + 1) + '-' + z(d.getDate()); }, n);

function seedKarten(karten, extra = {}) {
  const s = seedBasis();
  s.karten = karten.map((k, i) => ({ typ: 'karte', fachId: 'f3', box: 1, faellig: iso(-1), erstellt: Date.now() - i, ...k }));
  Object.assign(s, extra);
  return s;
}

const starten = async (page) => {
  await oeffne(page, 'lernen');
  await page.locator('[data-abfrage=""]').click();
  await expect(page.locator('#flip')).toBeVisible();
};
const vorne = (page) => page.locator('#qVorne > span').first().textContent();
const knopf = (page, n) => page.locator(`#qact [data-note="${n}"]`);

test.describe('Abfrage', () => {
  test.afterEach(async ({ fehler }) => {
    expect(fehler, 'Konsolenfehler').toEqual([]);
  });

  test.describe('Tastatur und drei Bewertungen', () => {
    test.use({ seed: seedKarten([
      { id: 'k1', vorne: 'dog', hinten: 'Hund', box: 2 },
      { id: 'k2', vorne: 'cat', hinten: 'Katze', box: 3 },
      { id: 'k3', vorne: 'house', hinten: 'Haus', box: 1 },
    ]) });

    test('Leertaste dreht um, 1/2/3 bewertet und speichert Fach und Termin', async ({ page }) => {
      await starten(page);
      const wahl = { dog: '3', cat: '2' };
      let hausGesehen = 0;
      for (let runde = 0; runde < 4; runde++) {
        const v = (await vorne(page)).trim();
        await expect(page.locator('#qact')).toBeHidden();
        // Nummern vor dem Umdrehen tun nichts
        await page.keyboard.press('3');
        await expect(page.locator('#flip')).not.toHaveClass(/\bon\b/);
        await page.keyboard.press(runde % 2 ? 'Enter' : ' ');
        await expect(page.locator('#flip')).toHaveClass(/\bon\b/);
        await expect(page.locator('#qact')).toBeVisible();
        if (v === 'dog') {
          await expect(knopf(page, 1).locator('small')).toHaveText('jetzt');
          await expect(knopf(page, 2).locator('small')).toHaveText('morgen');
          await expect(knopf(page, 3).locator('small')).toHaveText('in 4 Tagen');
        }
        if (v === 'house') {
          hausGesehen++;
          await page.keyboard.press(hausGesehen === 1 ? '1' : '3');
          if (hausGesehen === 1) {
            const s = await gespeichert(page);
            const k3 = s.karten.find((k) => k.id === 'k3');
            expect(k3.box).toBe(1);
            expect(k3.faellig).toBe(await tagIn(page, 0));
          }
        } else {
          await page.keyboard.press(wahl[v]);
        }
      }
      expect(hausGesehen).toBe(2);
      // Zusammenfassung
      await expect(page.locator('#sheetTitle')).toHaveText('Geschafft');
      await expect(page.locator('#sheet .done b')).toHaveText('2');
      await expect(page.locator('#sheet .done')).toContainText('von 4 Antworten gewusst');
      const kacheln = page.locator('#qsum .tile');
      await expect(kacheln.nth(0)).toContainText('1schwer');
      await expect(kacheln.nth(1)).toContainText('1nochmal');
      await expect(kacheln.nth(2)).toContainText('2Karten ein Fach höher');

      const s = await gespeichert(page);
      const k = (id) => s.karten.find((x) => x.id === id);
      expect(k('k1')).toMatchObject({ box: 3, faellig: await tagIn(page, 4) }); // Gewusst: Fach +1
      expect(k('k2')).toMatchObject({ box: 3, faellig: await tagIn(page, 2) }); // Schwer: Fach bleibt, halber Abstand
      expect(k('k3')).toMatchObject({ box: 2, faellig: await tagIn(page, 2) }); // erst Nochmal, dann Gewusst
    });

    test('Richtung umkehren zeigt die Rückseite zuerst und bleibt gemerkt', async ({ page }) => {
      await starten(page);
      const v = (await vorne(page)).trim();
      await page.locator('#qUmk').click();
      await expect(page.locator('#qUmk')).toHaveAttribute('aria-pressed', 'true');
      const erwartet = { dog: 'Hund', cat: 'Katze', house: 'Haus' }[v];
      expect((await vorne(page)).trim()).toBe(erwartet);
      expect((await gespeichert(page)).profil.abfrageUmkehr).toBe(true);
    });

    test('Flip ohne Drehung bei reduzierter Bewegung', async ({ page }) => {
      await starten(page);
      await page.locator('#flip').click();
      await expect(page.locator('#qHinten')).toBeVisible();
      expect(await page.locator('#flip .in').evaluate((e) => getComputedStyle(e).transform)).toBe('none');
      await expect(page.locator('#qVorne')).toBeHidden();
    });
  });

  test.describe('Tipp-Modus', () => {
    test.use({ seed: seedKarten([{ id: 'k1', vorne: 'girl', hinten: 'das Mädchen', box: 2 }]) });

    test('tolerant vergleichen', async ({ page }) => {
      await oeffne(page, 'lernen');
      const r = await page.evaluate(() => {
        const n = (a, b) => kVergleich(a, b).note;
        return {
          gross: n('MÄDCHEN', 'Mädchen'),
          umlaut: n('maedchen', 'Mädchen'),
          sz: n('Strasse', 'Straße'),
          satz: n('  Hund!!! ', 'Hund.'),
          artikel: n('Mädchen', 'das Mädchen'),
          tippfehler: n('Madchen', 'Mädchen'),
          alternative: n('Pkw', 'Auto, Pkw'),
          teil: n('Photosynthese', 'Photosynthese mit Licht und Wasser'),
          falsch: n('Katze', 'Hund'),
          leer: n('', 'Hund'),
          kurzStreng: n('Hut', 'Hund'),
        };
      });
      expect(r).toEqual({ gross: 3, umlaut: 3, sz: 3, satz: 3, artikel: 3, tippfehler: 3, alternative: 3, teil: 2, falsch: 1, leer: 1, kurzStreng: 1 });
    });

    test('Antwort tippen, prüfen, Vorschlag, eigene Entscheidung', async ({ page }) => {
      await starten(page);
      await page.locator('#qTipp').click();
      await expect(page.locator('#qTipp')).toHaveAttribute('aria-pressed', 'true');
      expect((await gespeichert(page)).profil.abfrageTipp).toBe(true);
      await expect(page.locator('#qin')).toBeVisible();
      // Leertaste im Eingabefeld tippt, dreht nicht um
      await expect(page.locator('#qin')).toBeFocused();
      await page.keyboard.type('madchen 1');
      await expect(page.locator('#flip')).not.toHaveClass(/\bon\b/);
      await expect(page.locator('#qin')).toHaveValue('madchen 1');
      await page.locator('#qin').fill('Madchen!');
      await page.keyboard.press('Enter');
      await expect(page.locator('#flip')).toHaveClass(/\bon\b/);
      await expect(page.locator('#qres')).toContainText('Richtig');
      await expect(knopf(page, 3)).toHaveClass(/vorschlag/);
      await expect(knopf(page, 3)).toBeFocused();
      // Nutzer entscheidet selbst: Schwer
      await page.keyboard.press('2');
      await expect(page.locator('#sheetTitle')).toHaveText('Geschafft');
      const k1 = (await gespeichert(page)).karten[0];
      expect(k1).toMatchObject({ box: 2, faellig: await tagIn(page, 1) });
    });

  });

  test.describe('Tipp-Modus gemerkt', () => {
    test.use({ seed: (() => { const s = seedKarten([{ id: 'k1', vorne: 'girl', hinten: 'das Mädchen' }]); s.profil.abfrageTipp = true; return s; })() });

    test('falsche Antwort schlägt Nochmal vor', async ({ page }) => {
      await starten(page);
      await expect(page.locator('#qTipp')).toHaveAttribute('aria-pressed', 'true');
      await expect(page.locator('#qin')).toBeFocused();
      await page.locator('#qin').fill('Junge');
      await page.locator('#qCheck').click();
      await expect(page.locator('#qres')).toContainText('Deine Antwort: Junge');
      await expect(knopf(page, 1)).toHaveClass(/vorschlag/);
    });
  });

  test.describe('Prüfungs-Kappung', () => {
    test.use({ seed: seedKarten([
      { id: 'k1', fachId: 'f1', pruefungId: 'p1', vorne: 'bald', hinten: 'Antwort', box: 4 },
      { id: 'k2', fachId: 'f1', pruefungId: 'p2', vorne: 'heute', hinten: 'Antwort', box: 2 },
      { id: 'k3', fachId: 'f1', pruefungId: 'p3', vorne: 'vorbei', hinten: 'Antwort', box: 2 },
    ], { pruefungen: [
      { id: 'p1', fachId: 'f1', art: 'Klassenarbeit', datum: iso(3), themen: 'Brüche' },
      { id: 'p2', fachId: 'f1', art: 'Test', datum: iso(0), themen: 'Prozent' },
      { id: 'p3', fachId: 'f1', art: 'Test', datum: iso(-2), themen: 'Alt' },
    ] }) });

    test('nächster Termin spätestens am Tag vor der Prüfung', async ({ page }) => {
      await starten(page);
      const gesehen = {};
      for (let i = 0; i < 3; i++) {
        const v = (await vorne(page)).trim();
        await page.keyboard.press(' ');
        gesehen[v] = (await knopf(page, 3).locator('small').innerText()).trim();
        if (v === 'bald') expect((await knopf(page, 2).locator('small').innerText()).trim()).toBe('in 2 Tagen\nvor der Prüfung');
        await page.keyboard.press('3');
      }
      expect(gesehen).toEqual({ bald: 'in 2 Tagen\nvor der Prüfung', heute: 'heute\nPrüfungstag', vorbei: 'in 4 Tagen' });
      const s = await gespeichert(page);
      const k = (id) => s.karten.find((x) => x.id === id);
      expect(k('k1')).toMatchObject({ box: 5, faellig: await tagIn(page, 2) });
      expect(k('k2')).toMatchObject({ box: 3, faellig: await tagIn(page, 0) });
      expect(k('k3')).toMatchObject({ box: 3, faellig: await tagIn(page, 4) });
    });
  });

  test.describe('Unvollständige Karten', () => {
    test.use({ seed: seedKarten([
      { id: 'k1', vorne: 'nur vorne' },
      { id: 'k2', hinten: 'nur hinten' },
      { id: 'k3', vorne: 'beides', hinten: 'da', box: 'x' },
    ]) });

    test('Stapel und Abfrage stürzen nicht ab', async ({ page }) => {
      await oeffne(page, 'lernen');
      await page.locator('[data-deck="f3"]').first().click();
      const sheet = page.locator('#sheet');
      await expect(sheet).toContainText('Ohne Rückseite');
      await expect(sheet).toContainText('Ohne Vorderseite');
      await expect(sheet).toContainText('beides');
      await page.keyboard.press('Escape');
      await page.locator('[data-abfrage=""]').click();
      for (let i = 0; i < 3; i++) {
        await page.keyboard.press(' ');
        await page.keyboard.press('3');
      }
      await expect(page.locator('#sheetTitle')).toHaveText('Geschafft');
    });
  });
});

test.describe('Abfrage barrierefrei', () => {
  const AxeBuilder = require('@axe-core/playwright').default;
  test.use({ seed: seedKarten([{ id: 'k1', fachId: 'f1', pruefungId: 'p1', vorne: 'Wie kürzt man?', hinten: 'Zähler und Nenner teilen', box: 3 }]) });
  const axe = async (page, wo) => {
    const r = await new AxeBuilder({ page }).include('#sheet').withTags(['wcag2a', 'wcag2aa']).analyze();
    expect(r.violations.filter((v) => ['serious', 'critical'].includes(v.impact)).map((v) => v.id), wo).toEqual([]);
  };
  test('Vorderseite, Tipp-Modus und Zusammenfassung ohne schwere Verstöße', async ({ page, fehler }) => {
    await starten(page);
    await axe(page, 'Vorderseite');
    await page.locator('#qTipp').click();
    await page.locator('#qin').fill('Zaehler und Nenner teilen');
    await page.locator('#qCheck').click();
    await expect(knopf(page, 3)).toBeFocused();
    await axe(page, 'Tipp-Modus geprüft');
    await page.keyboard.press('Enter');
    await expect(page.locator('#sheetTitle')).toHaveText('Geschafft');
    await axe(page, 'Zusammenfassung');
    expect(fehler).toEqual([]);
  });
});
