const { test, expect, oeffne, gespeichert, iso } = require('../fixtures');

// Kernabläufe über die Oberfläche, danach Neuladen: Daten müssen aus localStorage zurückkommen.
test.describe('Kernabläufe', () => {
  test.afterEach(async ({ fehler }) => {
    expect(fehler, 'Konsolenfehler').toEqual([]);
  });

  test('Fach anlegen', async ({ page }) => {
    await oeffne(page, 'faecher');
    await page.locator('#neuesFach').click();
    await page.locator('#fn').fill('Astronomie');
    await page.locator('#fl').fill('Frau Sterne');
    await page.locator('#fSave').click();
    await expect(page.locator('#view')).toContainText('Astronomie');

    await page.reload();
    await expect(page.locator('#view')).toContainText('Astronomie');
    const s = await gespeichert(page);
    expect(s.faecher.map((f) => f.name)).toContain('Astronomie');
  });

  test('Stunde anlegen', async ({ page }) => {
    await oeffne(page, 'plan');
    await page.locator('#neueStunde').click();
    await page.locator('#sf').selectOption('f3');
    await page.locator('#st').selectOption('3');
    await page.locator('#sb').fill('13:00');
    await page.locator('#se').fill('13:45');
    await page.locator('#sSave').click();
    await expect(page.locator('#sheetbg')).not.toHaveClass(/open/);

    await page.reload();
    await expect(page.locator('#view')).toHaveAttribute('data-v', 'plan');
    const s = await gespeichert(page);
    expect(s.stunden).toContainEqual(expect.objectContaining({ fachId: 'f3', tag: 3, beginn: '13:00', ende: '13:45' }));
    await expect(page.locator('#view')).toContainText('13:00');
  });

  test('Prüfung anlegen', async ({ page }) => {
    const datum = iso(10);
    await oeffne(page, 'pruefungen');
    await page.locator('#neuePruefung').click();
    await page.locator('#pf').selectOption('f2');
    await page.locator('#pd').fill(datum);
    await page.locator('#pa').selectOption({ index: 1 });
    await page.locator('#pt').fill('Gedichtanalyse Romantik');
    await page.locator('#pSave').click();
    await expect(page.locator('#sheetbg')).not.toHaveClass(/open/);

    await page.reload();
    const s = await gespeichert(page);
    const p = s.pruefungen.find((x) => x.themen === 'Gedichtanalyse Romantik');
    expect(p).toMatchObject({ fachId: 'f2', datum });
    await page.locator(`.row[data-open-pruefung="${p.id}"]`).first().click();
    await expect(page.locator('#sheet')).toContainText('Gedichtanalyse Romantik');
  });

  test('Note eintragen', async ({ page }) => {
    await oeffne(page, 'noten');
    await page.locator('#neueNote').click();
    await page.locator('#nf').selectOption('f3');
    await page.locator('#nw').fill('2-');
    await page.locator('#nSave').click();
    await expect(page.locator('#sheetbg')).not.toHaveClass(/open/);

    await page.reload();
    await expect(page.locator('#view')).toHaveAttribute('data-v', 'noten');
    const s = await gespeichert(page);
    const neu = s.noten.filter((n) => n.fachId === 'f3');
    expect(neu).toHaveLength(1);
    expect(Number(neu[0].wert)).toBeGreaterThan(2);
    expect(Number(neu[0].wert)).toBeLessThan(3);
    await expect(page.locator('#view')).toContainText('Englisch');
  });

  test('Hausaufgabe abhaken', async ({ page }) => {
    await oeffne(page, 'aufgaben');
    await page.locator('[data-ck="a1"]').click();
    await expect(page.locator('[data-ck="a1"]')).toHaveClass(/\bon\b/);

    await page.reload();
    await expect(page.locator('#view')).toHaveAttribute('data-v', 'aufgaben');
    await expect(page.locator('[data-ck="a1"]')).toHaveClass(/\bon\b/);
    await expect(page.locator('#view')).toContainText('Erledigt');
    const s = await gespeichert(page);
    expect(s.aufgaben.find((a) => a.id === 'a1').erledigt).toBe(true);
  });
});
