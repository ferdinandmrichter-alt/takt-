const { test, expect, seedBasis, oeffne, iso } = require('../fixtures');

// Jede Nutzlast setzt window.__xss oder ein Element mit data-xss, falls sie ausgeführt bzw. als HTML eingefügt wird.
const IMG = '<img src=x data-xss onerror="window.__xss=1">';
const SCRIPT = '"><script data-xss>window.__xss=1</script>';
const SVG = "'><svg data-xss onload=\"window.__xss=1\"></svg>";
const JS_URL = 'javascript:window.__xss=1';
const ALLES = `${IMG}${SCRIPT}${SVG} ${JS_URL}`;

function boeserSeed() {
  const s = seedBasis();
  s.profil.schule = { name: 'Schule ' + ALLES, ort: JS_URL, land: 'Bayern' };
  s.faecher[0].name = 'Mathe ' + IMG;
  s.faecher[0].lehrer = 'Frau ' + SCRIPT;
  s.faecher[1].name = 'Deutsch ' + SCRIPT;
  s.faecher[2].name = 'Englisch ' + SVG;
  s.faecher[2].farbe = 'red" onmouseover="window.__xss=1';
  s.stunden[0].raum = '<b data-xss>x</b>';
  s.pruefungen[0].themen = 'Brüche ' + ALLES;
  s.pruefungen[0].thema = 'Brüche ' + ALLES;
  s.pruefungen.push({ id: 'p2', fachId: 'f2', art: 'Test ' + IMG, datum: iso(6), themen: SVG });
  s.aufgaben[0].text = 'Aufsatz ' + ALLES;
  s.karten[0].vorne = 'dog ' + IMG;
  s.karten[0].hinten = 'Hund ' + SCRIPT;
  s.zettel[0].titel = 'Zettel ' + IMG;
  s.zettel[0].md = [
    '# Brüche ' + IMG,
    '- **a/b** <script data-xss>window.__xss=1</script>',
    '- [Link](' + JS_URL + ')',
    '> Zitat ' + SVG,
    '| a ' + IMG + ' | b |',
    '|---|---|',
    '| `' + SCRIPT + '` | __' + SVG + '__ |',
    '*' + IMG + '*',
    'Text ' + ALLES,
  ].join('\n');
  s.material[0].text = 'Notiz ' + ALLES;
  s.material.push({ id: 'm2', fachId: 'f1', typ: 'pdf', name: 'Datei ' + IMG + '.pdf', inhalt: 'Inhalt ' + ALLES, assetId: JS_URL, erstellt: Date.now() });
  return s;
}

/** Sucht nach Spuren einer Ausführung oder eingeschleusten Elementen. */
async function pruefeSauber(page, fehler, wo) {
  const funde = await page.evaluate(() => {
    const f = [];
    if (window.__xss) f.push('window.__xss gesetzt');
    document.querySelectorAll('[data-xss]').forEach((e) => f.push('eingeschleust: <' + e.tagName.toLowerCase() + '>'));
    document.querySelectorAll('img[src="x"]').forEach(() => f.push('eingeschleust: <img src=x>'));
    document.querySelectorAll('*').forEach((e) => {
      for (const a of e.attributes) {
        if (/^on/i.test(a.name) && /__xss/.test(a.value)) f.push('Event-Attribut ' + a.name + ' an <' + e.tagName.toLowerCase() + '>');
        if (['href', 'src', 'action', 'formaction'].includes(a.name) && /^\s*javascript:/i.test(a.value)) f.push('javascript:-URL in ' + a.name);
      }
    });
    return f;
  });
  expect(funde, `${wo}: XSS-Spuren`).toEqual([]);
  expect(fehler.filter((x) => x.startsWith('dialog')), `${wo}: Dialoge`).toEqual([]);
}

const ANSICHTEN = [
  ['start', 'morgen'], ['morgen'], ['plan'], ['aufgaben'], ['pruefungen'], ['noten'], ['lernen'],
  ['faecher'], ['einstellungen'], ['datenschutz'], ['konto'],
];

test.describe('XSS', () => {
  test.use({ seed: boeserSeed() });

  test('Angriffs-Texte werden auf keiner Ansicht ausgeführt', async ({ page, fehler }) => {
    for (const [hash, erwartet] of ANSICHTEN) {
      await oeffne(page, hash, erwartet);
      await pruefeSauber(page, fehler, '#' + hash);
    }
  });

  test('Detailansichten bleiben sauber', async ({ page, fehler }) => {
    const sheet = page.locator('#sheet');
    const zu = async () => { await page.keyboard.press('Escape'); await expect(page.locator('#sheetbg')).not.toHaveClass(/open/); };

    // Lernzettel
    await oeffne(page, 'lernen');
    await page.locator('[data-zettel="z1"]').click();
    await expect(sheet.locator('article, .zettel, h1, h2, h3').first()).toBeVisible();
    await pruefeSauber(page, fehler, 'Lernzettel');
    await zu();

    // Karteikarten-Stapel
    await page.locator('[data-deck="f3"]').click();
    await expect(sheet).toContainText('dog');
    await pruefeSauber(page, fehler, 'Karteikarten');
    await zu();

    // Abfrage mit Vorder- und Rückseite
    await page.locator('[data-abfrage=""]').click();
    await expect(page.locator('#flip')).toContainText('dog');
    await page.locator('#flip').click();
    await pruefeSauber(page, fehler, 'Abfrage');
    await zu();

    // Prüfung mit Themen
    await oeffne(page, 'pruefungen');
    await page.locator('.row[data-open-pruefung="p1"]').first().click();
    await expect(sheet).toContainText('Brüche');
    await pruefeSauber(page, fehler, 'Prüfung');
    await zu();

    // Material: Notiz und PDF
    for (const id of ['m1', 'm2']) {
      await oeffne(page, 'morgen');
      await page.locator(`.row[data-open-mat="${id}"]`).first().click();
      await expect(sheet).toBeVisible();
      await pruefeSauber(page, fehler, 'Material ' + id);
      await zu();
    }

    // Bearbeiten-Formulare: Fach und Aufgabe
    await oeffne(page, 'faecher');
    await page.locator('[data-edit-fach="f1"]').click();
    await expect(page.locator('#fn')).toHaveValue(/Mathe/);
    await pruefeSauber(page, fehler, 'Fach bearbeiten');
    await zu();
    await oeffne(page, 'aufgaben');
    await page.locator('[data-edit-aufgabe="a1"]').click();
    await expect(page.locator('#at')).toHaveValue(/Aufsatz/);
    await pruefeSauber(page, fehler, 'Aufgabe bearbeiten');
  });
});
