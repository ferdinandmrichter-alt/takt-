const { test, expect, seedBasis } = require('../fixtures');

// Einrichtung noch offen: die App zeigt #setup mit der Schulsuche.
const seed = seedBasis();
seed.profil = { introAus: true };

test.describe('Schulsuche', () => {
  test.use({ seed });

  test('"Gymnasium München" findet Treffer aus data/schulen', async ({ page, fehler }) => {
    const geladen = [];
    page.on('response', (r) => { if (/\/data\/schulen\/[A-Z]{2}\.json/.test(r.url())) geladen.push(r.status()); });
    await page.goto('/#morgen');
    await expect(page.locator('#view')).toHaveAttribute('data-v', 'setup');
    await page.locator('#sq').fill('Gymnasium München');
    const treffer = page.locator('#sres button[data-s]');
    await expect(treffer.first()).toBeVisible({ timeout: 15_000 });
    expect(await treffer.count()).toBeGreaterThan(0);
    await expect(treffer.first()).toContainText(/München/);
    expect(geladen.length).toBeGreaterThan(0);
    expect(geladen.every((s) => s === 200)).toBe(true);
    expect(fehler).toEqual([]);
  });
});
