const { test, expect, oeffne, gespeichert, seedBasis } = require('../fixtures');

// Motivation in "Lernen": Tagesziel, Serie mit Schutztag, Abzeichen.
// Feste Uhr: Donnerstag, 10.12.2026. Woche Mo 7.12. bis So 13.12.
const HEUTE = new Date('2026-12-10T12:00:00+01:00');
const e = (d, m = 20, f = 'f1') => ({ d, m, f });

function seedMit(profil) {
  const s = seedBasis();
  Object.assign(s.profil, profil);
  return s;
}

test.describe('Motivation', () => {
  test.beforeEach(async ({ page }) => {
    await page.clock.setFixedTime(HEUTE);
  });
  test.afterEach(async ({ fehler }) => {
    expect(fehler, 'Konsolenfehler').toEqual([]);
  });

  test.describe('Serie mit Schutztag', () => {
    // Vorwoche Mo–Fr gelernt, Wochenende frei (neutral), diese Woche Mo+Di, Mi fehlt (Schutztag), Do heute.
    test.use({ seed: seedMit({ lern: ['2026-11-30', '2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04', '2026-12-07', '2026-12-08', '2026-12-10'].map((d) => e(d)) }) });

    test('ein fehlender Schultag pro Woche reißt die Serie nicht', async ({ page }) => {
      await oeffne(page, 'lernen');
      await expect(page.locator('#view h1')).toHaveText('8 Tage in Folge.');
      await expect(page.locator('.zpill.schutz')).toHaveText('Schutztag genutzt');
      await expect(page.locator('.zhint')).toContainText('Mittwoch');
    });

    test('Regeln an konstruierten Daten', async ({ page }) => {
      await oeffne(page, 'lernen');
      const faelle = [
        // zwei Fehltage in derselben Woche (Di + Mi): Serie beginnt nach dem ersten neu, nur heute zählt
        { tage: ['2026-12-04', '2026-12-07', '2026-12-10'], h1: '1 Tag in Folge.', schutz: 'Schutztag genutzt' },
        // keine Lücke
        { tage: ['2026-12-07', '2026-12-08', '2026-12-09', '2026-12-10'], h1: '4 Tage in Folge.', schutz: 'Schutztag frei' },
        // heute noch nicht gelernt: Serie bleibt stehen
        { tage: ['2026-12-07', '2026-12-08', '2026-12-09'], h1: '3 Tage in Folge.', schutz: 'Schutztag frei' },
        // je ein Fehltag in zwei Wochen (Mi 2.12. und Di 8.12.): beide geschützt, Wochenende neutral
        { tage: ['2026-11-30', '2026-12-01', '2026-12-03', '2026-12-04', '2026-12-07', '2026-12-09', '2026-12-10'], h1: '7 Tage in Folge.', schutz: 'Schutztag genutzt' },
        // Wochenende gelernt zählt mit
        { tage: ['2026-12-04', '2026-12-05', '2026-12-06', '2026-12-07', '2026-12-08', '2026-12-09', '2026-12-10'], h1: '7 Tage in Folge.', schutz: 'Schutztag frei' },
        // länger nichts gelernt: Serie ist weg
        { tage: ['2026-11-16', '2026-11-17', '2026-11-18'], h1: 'Heute ist ein guter Tag zum Anfangen.', schutz: null },
      ];
      for (const f of faelle) {
        await page.evaluate((tage) => {
          const s = JSON.parse(localStorage.getItem('schulapp-v1'));
          s.profil.lern = tage.map((d) => ({ d, m: 20, f: 'f1' }));
          localStorage.setItem('schulapp-v1', JSON.stringify(s));
        }, f.tage);
        await page.reload();
        await expect(page.locator('#view h1'), f.tage.join(',')).toHaveText(f.h1);
        if (f.schutz) await expect(page.locator('.zpill.schutz'), f.tage.join(',')).toHaveText(f.schutz);
      }
    });
  });

  test.describe('ohne Lücke', () => {
    test.use({ seed: seedMit({ lern: ['2026-12-07', '2026-12-08', '2026-12-09'].map((d) => e(d)) }) });
    test('Schutztag frei wird angezeigt', async ({ page }) => {
      await oeffne(page, 'lernen');
      await expect(page.locator('#view h1')).toHaveText('3 Tage in Folge.');
      await expect(page.locator('.zpill.schutz')).toHaveText('Schutztag frei');
    });
  });

  test.describe('Tagesziel', () => {
    test.use({ seed: seedMit({ lern: [e('2026-12-10', 15)] }) });

    test('Standard 20, in Lernen änderbar und gespeichert', async ({ page }) => {
      await oeffne(page, 'lernen');
      const ring = page.locator('.zring');
      await expect(ring).toHaveAttribute('aria-label', 'Heute 15 von 20 Minuten Tagesziel');
      await expect(page.locator('.zstat')).toHaveText('Noch 5 Minuten');
      await page.locator('[data-tagesziel="10"]').click();
      await expect(page.locator('.zstat')).toHaveText('Tagesziel geschafft');
      await expect(page.locator('[data-tagesziel="10"]')).toHaveAttribute('aria-pressed', 'true');
      expect((await gespeichert(page)).profil.tagesziel).toBe(10);

      await page.reload();
      await expect(page.locator('.zring')).toHaveAttribute('aria-label', 'Heute 15 von 10 Minuten Tagesziel');
    });

    test('in den Einstellungen änderbar', async ({ page }) => {
      await oeffne(page, 'einstellungen');
      await expect(page.locator('[data-tagesziel="20"]')).toHaveAttribute('aria-pressed', 'true');
      await page.locator('[data-tagesziel="45"]').click();
      await expect(page.locator('[data-tagesziel="45"]')).toHaveAttribute('aria-pressed', 'true');
      expect((await gespeichert(page)).profil.tagesziel).toBe(45);
      await oeffne(page, 'lernen');
      await expect(page.locator('.lziel h2 .sub')).toHaveText('45 Min. pro Tag');
    });
  });

  test.describe('Abzeichen', () => {
    test.use({ seed: seedMit({ lern: [e('2026-12-10', 45, 'f2')] }) });

    test('erreichte Abzeichen werden gezeigt, gemeldet und mit Datum gespeichert', async ({ page }) => {
      await oeffne(page, 'lernen');
      await expect(page.locator('#toast')).toHaveText('Neue Abzeichen: Erste Spur, Tagwerk, Tiefgang');
      for (const id of ['spur', 'tagwerk', 'tiefgang']) {
        await expect(page.locator(`[data-abz="${id}"]`)).toHaveClass(/\bon\b/);
        await expect(page.locator(`[data-abz="${id}"]`)).toHaveClass(/\bneu\b/);
      }
      await expect(page.locator('[data-abz="serie7"]')).not.toHaveClass(/\bon\b/);
      await expect(page.locator('[data-abz="serie7"] [role=progressbar]')).toHaveAttribute('aria-valuenow', '1');
      await expect(page.locator('.abzsec h2 .sub')).toHaveText('3 von 12');
      const ab = (await gespeichert(page)).profil.abzeichen;
      expect(ab).toEqual({ spur: '2026-12-10', tagwerk: '2026-12-10', tiefgang: '2026-12-10' });

      // Beim nächsten Öffnen keine erneute Meldung, Abzeichen bleibt erreicht
      await page.reload();
      await expect(page.locator('[data-abz="tiefgang"]')).toHaveClass(/\bon\b/);
      await expect(page.locator('[data-abz="tiefgang"]')).not.toHaveClass(/\bneu\b/);
      await expect(page.locator('[data-abz="tiefgang"] .abzd')).toHaveText('Erreicht heute');
    });

    test('Import behält Tagesziel und Abzeichen, verwirft Unsinn', async ({ page }) => {
      await oeffne(page, 'einstellungen');
      const daten = { app: 'takt', profil: { setupDone: true, introAus: true, tagesziel: 45, abzeichen: { spur: '2026-01-02', fremd: '2026-01-02', tiefgang: 'kaputt' }, zaehl: { karten: 7, 'X<': 3 } }, faecher: [{ id: 'f1', name: 'Mathe', farbe: '#5db2f7' }] };
      await page.locator('#import').click();
      await page.locator('#im').fill(JSON.stringify(daten));
      await page.locator('#imGo').click();
      await expect(page.locator('#sheetbg')).not.toHaveClass(/open/);
      const p = (await gespeichert(page)).profil;
      expect(p.tagesziel).toBe(45);
      expect(p.abzeichen).toEqual({ spur: '2026-01-02' });
      expect(p.zaehl).toEqual({ karten: 7 });
    });
  });
});
