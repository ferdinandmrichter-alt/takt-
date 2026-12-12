const AxeBuilder = require('@axe-core/playwright').default;
const { test, expect, oeffne } = require('../fixtures');

const ANSICHTEN = [
  ['start', 'morgen'], ['morgen'], ['plan'], ['aufgaben'], ['pruefungen'], ['noten'], ['lernen'],
  ['faecher'], ['einstellungen'], ['datenschutz'], ['konto'],
];

// heading-order ist bekannt (best-practice, nicht Teil von wcag2a/wcag2aa) und wird hier nicht hart geprüft.
const SCHWER = ['serious', 'critical'];

test.describe('Barrierefreiheit (axe wcag2a + wcag2aa)', () => {
  for (const [hash, erwartet] of ANSICHTEN) {
    test(`#${hash} ohne schwere Verstöße`, async ({ page }) => {
      await oeffne(page, hash, erwartet);
      await page.waitForLoadState('networkidle');
      const r = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).disableRules(['heading-order']).analyze();
      const schwer = r.violations
        .filter((v) => SCHWER.includes(v.impact))
        .map((v) => `${v.id} (${v.impact}) x${v.nodes.length}: ${v.nodes.slice(0, 3).map((n) => n.target.join(' ')).join(' | ')}`);
      expect(schwer, `#${hash}: axe-Verstöße`).toEqual([]);
    });
  }
});

// Geöffnete Sheets (Formulare) mitprüfen: axe nur auf dem Sheet, der Hintergrund ist dann inaktiv.
const SHEETS = [
  ['Prüfung anlegen', 'pruefungen', async (page) => page.locator('#neuePruefung').click()],
  ['Note anlegen', 'noten', async (page) => page.locator('#neueNote').click()],
  ['Aufgabe anlegen', 'aufgaben', async (page) => page.locator('#neueAufgabe').click()],
  ['Fach anlegen', 'faecher', async (page) => page.locator('#neuesFach').click()],
  ['Karte anlegen', 'lernen', async (page) => page.evaluate(() => karteSheet(null, 'f3'))],
  ['Material anlegen', 'morgen', async (page) => page.locator('#fab').click()],
  ['Prüfung ansehen', 'pruefungen', async (page) => page.locator('[data-open-pruefung="p1"]').first().click()],
];

test.describe('Barrierefreiheit in Sheets (axe wcag2a + wcag2aa)', () => {
  for (const [name, hash, oeffnen] of SHEETS) {
    test(`${name} ohne schwere Verstöße`, async ({ page }) => {
      await oeffne(page, hash);
      await oeffnen(page);
      await expect(page.locator('#sheetbg')).toHaveClass(/open/);
      const r = await new AxeBuilder({ page }).include('#sheet').withTags(['wcag2a', 'wcag2aa']).disableRules(['heading-order']).analyze();
      const schwer = r.violations
        .filter((v) => SCHWER.includes(v.impact))
        .map((v) => `${v.id} (${v.impact}) x${v.nodes.length}: ${v.nodes.slice(0, 3).map((n) => n.target.join(' ')).join(' | ')}`);
      expect(schwer, `${name}: axe-Verstöße`).toEqual([]);
    });
  }
});
