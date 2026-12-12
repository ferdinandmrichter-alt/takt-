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
