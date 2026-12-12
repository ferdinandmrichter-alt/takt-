const { test, expect, oeffne } = require('../fixtures');

// #start leitet im lokalen Modus mit fertiger Einrichtung auf #morgen weiter.
const ANSICHTEN = [
  ['start', 'morgen'], ['morgen'], ['plan'], ['aufgaben'], ['pruefungen'], ['noten'], ['lernen'],
  ['faecher'], ['einstellungen'], ['datenschutz'], ['konto'],
];

async function pruefeAnsicht(page, fehler, hash, erwartet) {
  await oeffne(page, hash, erwartet);
  await page.waitForLoadState('networkidle');
  const breite = await page.evaluate(() => ({ scroll: document.documentElement.scrollWidth, innen: document.documentElement.clientWidth }));
  expect(breite.scroll, `#${hash}: horizontale Scrollleiste`).toBeLessThanOrEqual(breite.innen);
  expect(fehler, `#${hash}: Konsolenfehler`).toEqual([]);
}

test.describe('Smoke mit Daten', () => {
  for (const [hash, erwartet] of ANSICHTEN) {
    test(`#${hash} lädt sauber`, async ({ page, fehler }) => {
      await pruefeAnsicht(page, fehler, hash, erwartet);
    });
  }
});

test.describe('Smoke ohne Daten', () => {
  test.use({ seed: null });
  for (const hash of ['start', 'datenschutz', 'konto']) {
    test(`#${hash} lädt sauber`, async ({ page, fehler }) => {
      await pruefeAnsicht(page, fehler, hash);
    });
  }
});
