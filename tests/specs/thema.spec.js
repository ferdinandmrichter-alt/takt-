const AxeBuilder = require('@axe-core/playwright').default;
const { test, expect, oeffne } = require('../fixtures');

// Erscheinungsbild: Dunkel (Standard), Hell, Wie System. Gespeichert nur auf dem Gerät (localStorage "takt-thema").

const thema = (page) => page.evaluate(() => document.documentElement.dataset.thema);
const metaFarbe = (page) => page.locator('meta[name="theme-color"]').getAttribute('content');
const hellSetzen = (page, wert = 'hell') => page.addInitScript((w) => { if (!sessionStorage.getItem('thema-gesetzt')) { localStorage.setItem('takt-thema', w); sessionStorage.setItem('thema-gesetzt', '1'); } }, wert);
const SCHWER = ['serious', 'critical'];
const kanal = (v) => ((v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
const leucht = (h) => { const [r, g, b] = [1, 3, 5].map((i) => kanal(parseInt(h.slice(i, i + 2), 16))); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
const kontrast = (a, b) => { const x = leucht(a), y = leucht(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
const pruefe = async (builder, name) => {
  const r = await builder.withTags(['wcag2a', 'wcag2aa']).disableRules(['heading-order']).analyze();
  const schwer = r.violations.filter((v) => SCHWER.includes(v.impact))
    .map((v) => `${v.id} (${v.impact}) x${v.nodes.length}: ${v.nodes.slice(0, 3).map((n) => n.target.join(' ')).join(' | ')}`);
  expect(schwer, `${name}: axe-Verstöße im hellen Thema`).toEqual([]);
};

test.describe('Erscheinungsbild', () => {
  test.afterEach(async ({ fehler }) => { expect(fehler, 'Konsolenfehler').toEqual([]); });

  test('Standard ist Dunkel, auch wenn das System hell ist', async ({ page }) => {
    await page.emulateMedia({ colorScheme: 'light' });
    await oeffne(page, 'morgen');
    expect(await thema(page)).toBe('dunkel');
    expect(await metaFarbe(page)).toBe('#070a0e');
    expect(await page.evaluate(() => getComputedStyle(document.body).color)).toBe('rgb(242, 246, 249)');
  });

  test('Umschalten in den Einstellungen wirkt sofort und bleibt nach Neuladen', async ({ page }) => {
    await oeffne(page, 'einstellungen');
    const gruppe = page.getByRole('group', { name: 'Erscheinungsbild' });
    await expect(gruppe.getByRole('button', { name: 'Dunkel' })).toHaveAttribute('aria-pressed', 'true');
    await gruppe.getByRole('button', { name: 'Hell' }).click();
    expect(await thema(page)).toBe('hell');
    await expect(gruppe.getByRole('button', { name: 'Hell' })).toHaveAttribute('aria-pressed', 'true');
    await expect(gruppe.getByRole('button', { name: 'Dunkel' })).toHaveAttribute('aria-pressed', 'false');
    expect(await metaFarbe(page)).toBe('#eaf0f5');
    expect(await page.evaluate(() => localStorage.getItem('takt-thema'))).toBe('hell');
    expect(await page.evaluate(() => getComputedStyle(document.body).color)).toBe('rgb(12, 29, 42)');
    // Nicht im Sync-Profil: bleibt auf dem Gerät
    expect(await page.evaluate(() => JSON.parse(localStorage.getItem('schulapp-v1')).profil.thema)).toBeUndefined();
    await page.reload();
    await expect(page.locator('#view')).toHaveAttribute('data-v', 'einstellungen');
    expect(await thema(page)).toBe('hell');
    await page.getByRole('group', { name: 'Erscheinungsbild' }).getByRole('button', { name: 'Dunkel' }).click();
    expect(await thema(page)).toBe('dunkel');
    expect(await metaFarbe(page)).toBe('#070a0e');
    expect(await page.evaluate(() => localStorage.getItem('takt-thema'))).toBeNull();
  });

  test('Thema steht schon vor dem ersten Rendern fest (kein Aufblitzen)', async ({ page }) => {
    await hellSetzen(page);
    // Beim ersten Parsen des Body muss data-thema schon gesetzt sein.
    await page.addInitScript(() => {
      new MutationObserver((_, o) => { if (document.body) { window.__themaBeimBody = document.documentElement.dataset.thema; o.disconnect(); } })
        .observe(document, { childList: true, subtree: true });
    });
    await oeffne(page, 'morgen');
    expect(await page.evaluate(() => window.__themaBeimBody)).toBe('hell');
    expect(await metaFarbe(page)).toBe('#eaf0f5');
  });

  test('„Wie System“ folgt prefers-color-scheme live', async ({ page }) => {
    await page.emulateMedia({ colorScheme: 'dark' });
    await oeffne(page, 'einstellungen');
    await page.getByRole('group', { name: 'Erscheinungsbild' }).getByRole('button', { name: 'Wie System' }).click();
    expect(await page.evaluate(() => localStorage.getItem('takt-thema'))).toBe('system');
    expect(await thema(page)).toBe('dunkel');
    await page.emulateMedia({ colorScheme: 'light' });
    await expect.poll(() => thema(page)).toBe('hell');
    expect(await metaFarbe(page)).toBe('#eaf0f5');
    await page.emulateMedia({ colorScheme: 'dark' });
    await expect.poll(() => thema(page)).toBe('dunkel');
    expect(await metaFarbe(page)).toBe('#070a0e');
  });

  test('Akzentfarbe im hellen Thema: abgedunkelte Werte, beim Zurückschalten wieder die hellen', async ({ page }) => {
    await hellSetzen(page);
    await oeffne(page, 'einstellungen');
    await page.locator('[data-akzent="kreide"]').click();
    const koralle = () => page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--koralle').trim());
    const hell = await koralle();
    expect(hell).not.toBe('#e4e8ee');
    // Kontrast gegen den hellen Grund mindestens 4.5:1
    const k = kontrast(hell, '#e9eff4');
    expect(k).toBeGreaterThanOrEqual(4.5);
    await page.getByRole('group', { name: 'Erscheinungsbild' }).getByRole('button', { name: 'Dunkel' }).click();
    expect(await koralle()).toBe('#e4e8ee');
  });
});

const ANSICHTEN = [
  ['start', 'morgen'], ['morgen'], ['plan'], ['aufgaben'], ['pruefungen'], ['noten'], ['lernen'],
  ['faecher'], ['einstellungen'], ['datenschutz'], ['konto'],
];
test.describe('Barrierefreiheit im hellen Thema (axe wcag2a + wcag2aa, inkl. color-contrast)', () => {
  for (const [hash, erwartet] of ANSICHTEN) {
    test(`#${hash} hell ohne schwere Verstöße`, async ({ page }) => {
      await hellSetzen(page);
      await oeffne(page, hash, erwartet);
      await page.waitForLoadState('networkidle');
      expect(await thema(page)).toBe('hell');
      await pruefe(new AxeBuilder({ page }), '#' + hash);
    });
  }
  test.describe('ohne Daten', () => {
  test.use({ seed: null });
  test('Startseite und Einrichtung hell', async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('takt-thema', 'hell'));
    await page.goto('/#start');
    await expect(page.locator('#view')).toHaveAttribute('data-v', 'start');
    await pruefe(new AxeBuilder({ page }), '#start leer');
    await page.goto('/#setup');
    await page.waitForTimeout(300);
    await pruefe(new AxeBuilder({ page }), '#setup');
  });
  });

  const SHEETS = [
    ['Prüfung anlegen', 'pruefungen', (page) => page.locator('#neuePruefung').click()],
    ['Note anlegen', 'noten', (page) => page.locator('#neueNote').click()],
    ['Aufgabe anlegen', 'aufgaben', (page) => page.locator('#neueAufgabe').click()],
    ['Material anlegen', 'morgen', (page) => page.locator('#fab').click()],
    ['Prüfung ansehen', 'pruefungen', (page) => page.locator('[data-open-pruefung="p1"]').first().click()],
    ['Abfrage', 'lernen', (page) => page.locator('[data-abfrage=""]').click()],
  ];
  for (const [name, hash, oeffnen] of SHEETS) {
    test(`Sheet ${name} hell ohne schwere Verstöße`, async ({ page }) => {
      await hellSetzen(page);
      await oeffne(page, hash);
      await oeffnen(page);
      await expect(page.locator('#sheetbg')).toHaveClass(/open/);
      await pruefe(new AxeBuilder({ page }).include('#sheet'), name);
    });
  }
});
