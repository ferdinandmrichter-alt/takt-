const AxeBuilder = require('@axe-core/playwright').default;
const { test, expect, seedBasis, oeffne, gespeichert, iso } = require('../fixtures');

// Mehr Arten zu üben: Quiz mit vier Antworten, Fehlerheft, Lernzettel → Karten.

function seedKarten(karten, extra = {}) {
  const s = seedBasis();
  s.karten = karten.map((k, i) => ({ typ: 'karte', fachId: 'f3', box: 1, faellig: iso(-1), erstellt: Date.now() - i, ...k }));
  Object.assign(s, extra);
  return s;
}

const VOKABELN = [
  { id: 'q1', vorne: 'dog', hinten: 'Hund' },
  { id: 'q2', vorne: 'cat', hinten: 'Katze' },
  { id: 'q3', vorne: 'house', hinten: 'Haus' },
  { id: 'q4', vorne: 'tree', hinten: 'Baum' },
  { id: 'q5', vorne: 'library', hinten: 'Bibliothek' },
];
const HINTEN = Object.fromEntries(VOKABELN.map((k) => [k.vorne, k.hinten]));

const optionen = (page) => page.locator('#qzOpts .qzo .qzt').allTextContents();
const frage = async (page) => (await page.locator('#qzFrage > span').textContent()).trim();

test.describe('Üben', () => {
  test.afterEach(async ({ fehler }) => {
    expect(fehler, 'Konsolenfehler').toEqual([]);
  });

  test.describe('Quiz', () => {
    test.use({ seed: seedKarten(VOKABELN) });

    test('vier Antworten mit Ablenkern aus dem Fach, Tastatur 1 bis 4, Ergebnis in der Box', async ({ page }) => {
      await oeffne(page, 'lernen');
      await page.locator('[data-quiz="f3"]').click();
      await expect(page.locator('#qzOpts .qzo')).toHaveCount(4);
      await expect(page.locator('#sheetTitle')).toContainText('Quiz · Englisch · 1 von 5');

      // Erste Frage: absichtlich falsch per Tastatur
      let v = await frage(page);
      let opts = await optionen(page);
      expect(new Set(opts).size).toBe(4);
      expect(opts).toContain(HINTEN[v]);
      for (const o of opts) expect(Object.values(HINTEN)).toContain(o);
      const falsch = opts.findIndex((o) => o !== HINTEN[v]);
      await page.keyboard.press(String(falsch + 1));
      const fBtn = page.locator(`#qzOpts [data-qz="${falsch}"]`);
      await expect(fBtn).toHaveClass(/falsch/);
      await expect(fBtn.locator('.qzm')).toHaveText('✗ Deine Wahl');
      const rBtn = page.locator('#qzOpts .qzo.richtig');
      await expect(rBtn).toHaveCount(1);
      await expect(rBtn.locator('.qzt')).toHaveText(HINTEN[v]);
      await expect(rBtn.locator('.qzm')).toHaveText('✓ Richtige Antwort');
      await expect(page.locator('#qzRes')).toHaveText('Nicht ganz. Richtig ist: ' + HINTEN[v]);
      // Weitere Tasten ändern nichts mehr
      await page.keyboard.press(String(opts.indexOf(HINTEN[v]) + 1));
      await expect(fBtn).toHaveClass(/falsch/);
      let s = await gespeichert(page);
      let k = s.karten.find((x) => x.vorne === v);
      expect(k.box).toBe(1);
      expect(k.fehl).toBe(1);
      await expect(page.locator('#qzNext')).toBeFocused();
      await page.keyboard.press('Enter');
      // Falsche Karte kommt am Ende nochmal: jetzt 6 Fragen
      await expect(page.locator('#sheetTitle')).toContainText('2 von 6');

      // Zweite Frage: richtig per Tastatur
      v = await frage(page);
      opts = await optionen(page);
      const r = opts.indexOf(HINTEN[v]);
      await page.keyboard.press(String(r + 1));
      await expect(page.locator(`#qzOpts [data-qz="${r}"]`)).toHaveClass(/richtig/);
      await expect(page.locator(`#qzOpts [data-qz="${r}"] .qzm`)).toHaveText('✓ Richtig');
      await expect(page.locator('#qzOpts .qzo.falsch')).toHaveCount(0);
      s = await gespeichert(page);
      k = s.karten.find((x) => x.vorne === v);
      expect(k.box).toBe(2);
      expect(k.serie).toBe(1);
      expect(k.faellig > iso(0)).toBe(true);

      // Rest mit Klick richtig beantworten, bis das Ergebnis kommt
      for (let i = 0; i < 4; i++) {
        await page.locator('#qzNext').click();
        const vv = await frage(page);
        await page.locator('#qzOpts .qzo', { hasText: HINTEN[vv] }).click();
      }
      await expect(page.locator('#qzNext')).toHaveText('Ergebnis ansehen');
      await page.locator('#qzNext').click();
      await expect(page.locator('#sheetTitle')).toHaveText('Quiz geschafft');
      await expect(page.locator('.done b')).toHaveText('5');
      s = await gespeichert(page);
      expect(s.profil.zaehl.karten).toBe(6);
    });

    test('Einstieg aus dem Deck', async ({ page }) => {
      await oeffne(page, 'lernen');
      await page.locator('.grow[data-deck="f3"]').click();
      await page.locator('#sheet [data-quiz="f3"]').click();
      await expect(page.locator('#qzOpts .qzo')).toHaveCount(4);
      await expect(page.locator('#sheet .khint')).toContainText('wählen');
    });
  });

  test.describe('Quiz mit zu wenig Karten', () => {
    test.use({ seed: seedKarten(VOKABELN.slice(0, 3)) });

    test('zeigt einen Hinweis statt des Quiz', async ({ page }) => {
      await oeffne(page, 'lernen');
      await expect(page.locator('[data-quiz]')).toHaveCount(0);
      await page.locator('.grow[data-deck="f3"]').click();
      await expect(page.locator('#sheet .ueben')).toContainText('Ab 4 Karten');
      await expect(page.locator('#sheet .ueben')).toContainText('fehlt noch eine Karte');
      await expect(page.locator('#sheet [data-quiz]')).toHaveCount(0);
    });
  });

  test.describe('Fehlerheft', () => {
    test.use({ seed: seedKarten([
      { id: 'k1', vorne: 'dog', hinten: 'Hund', fehl: 1 },
      { id: 'k2', vorne: 'cat', hinten: 'Katze', faellig: iso(3), box: 3 },
    ]) });

    test('zweimal „Nochmal“ bringt die Karte rein, dreimal „Gewusst“ in Folge wieder raus', async ({ page }) => {
      await oeffne(page, 'lernen');
      await expect(page.locator('.fheft')).toContainText('Gerade leer');
      await expect(page.locator('[data-fehlerheft]')).toHaveCount(0);

      // Abfrage: einmal Nochmal (fehl 1 → 2), dann Gewusst
      await page.locator('[data-abfrage=""]').click();
      await page.keyboard.press(' ');
      await page.keyboard.press('1');
      let k1 = (await gespeichert(page)).karten.find((k) => k.id === 'k1');
      expect(k1.fehl).toBe(2);
      expect(k1.serie).toBeUndefined();
      await page.keyboard.press(' ');
      await page.keyboard.press('3');
      await page.locator('#sheet [data-close]').last().click();

      const heft = page.locator('.fheft');
      await expect(heft.locator('.row')).toHaveCount(1);
      await expect(heft.locator('.row')).toContainText('dog');
      await expect(heft.locator('.row')).toContainText('Englisch · 2× nochmal');
      await expect(heft.locator('.fserie i.on')).toHaveCount(1);

      // Zweimal Fehlerheft üben (unabhängig von Fälligkeit), dann ist sie raus
      for (let runde = 2; runde <= 3; runde++) {
        await page.locator('[data-fehlerheft]').click();
        await expect(page.locator('#sheetTitle')).toContainText('1 von 1');
        await expect(page.locator('#qVorne')).toContainText('dog');
        await page.keyboard.press(' ');
        await page.keyboard.press('3');
        await expect(page.locator('#sheetTitle')).toHaveText('Geschafft');
        if (runde === 3) await expect(page.locator('#sheet')).toContainText('Eine Karte ist raus aus dem Fehlerheft.');
        await page.locator('#sheet .actions [data-close]').click();
      }
      k1 = (await gespeichert(page)).karten.find((k) => k.id === 'k1');
      expect(k1.fehl).toBeUndefined();
      expect(k1.serie).toBe(3);
      await expect(page.locator('.fheft .row')).toHaveCount(0);
      await expect(page.locator('.fheft')).toContainText('Gerade leer');
    });

    test('Import behält fehl und serie', async ({ page }) => {
      await oeffne(page, 'lernen');
      const r = await page.evaluate(() => importPruefen({ app: 'takt', profil: {}, faecher: [{ id: 'f1', name: 'A' }], karten: [
        { id: 'x1', fachId: 'f1', vorne: 'a', hinten: 'b', fehl: 3, serie: 1 },
        { id: 'x2', fachId: 'f1', vorne: 'c', hinten: 'd', fehl: 'viel', serie: -4 },
      ] }).karten);
      expect(r[0].fehl).toBe(3);
      expect(r[0].serie).toBe(1);
      expect(r[1].fehl).toBeUndefined();
      expect(r[1].serie).toBeUndefined();
    });
  });

  test.describe('Lernzettel → Karten', () => {
    const md = [
      '# Zellbiologie',
      '',
      '## Mitochondrien',
      'Kraftwerke der Zelle. Sie liefern Energie.',
      '',
      '- **Zellkern**: enthält die Erbinformation',
      '- **Ribosom:** baut Proteine',
      '- Vakuole – Speicher für Wasser',
      '- einfacher Stichpunkt ohne Erklärung',
      '',
      '| Begriff | Bedeutung |',
      '|---|---|',
      '| Osmose | Wanderung von Wasser durch eine Membran |',
      '| Diffusion | Ausgleich von Konzentrationen |',
      '| a | b | c |',
    ].join('\n');
    const s = seedKarten([{ id: 'alt', fachId: 'f2', vorne: 'Zellkern', hinten: 'alte Karte' }]);
    s.pruefungen.push({ id: 'p2', fachId: 'f2', art: 'Test', datum: iso(9), themen: 'Zellen' });
    s.zettel = [{ id: 'zb', typ: 'lernzettel', fachId: 'f2', pruefungId: 'p2', titel: 'Zellbiologie', md, erstellt: Date.now() }];
    test.use({ seed: s });

    test('Vorschläge nach den Regeln, abwählen, bearbeiten, Duplikat-Schutz', async ({ page }) => {
      await oeffne(page, 'lernen');
      await page.locator('[data-zettel="zb"]').click();
      await page.locator('[data-zkarten="zb"]').click();
      await expect(page.locator('#sheetTitle')).toHaveText('Karten vorschlagen');
      const vorne = await page.locator('#zkl .zkv').evaluateAll((els) => els.map((e) => e.value));
      expect(vorne).toEqual(['Mitochondrien', 'Zellkern', 'Ribosom', 'Vakuole', 'Osmose', 'Diffusion']);
      await expect(page.locator('#zkh0')).toHaveValue('Kraftwerke der Zelle. Sie liefern Energie.');
      await expect(page.locator('#zkh2')).toHaveValue('baut Proteine');
      // Zellkern gibt es schon im Fach: abgewählt und gesperrt
      await expect(page.locator('#zkc1')).toBeDisabled();
      await expect(page.locator('#zkc1')).not.toBeChecked();
      await expect(page.locator('#zkl .zk').nth(1)).toContainText('Gibt es schon');
      await expect(page.locator('#zkGo')).toHaveText('5 Karten übernehmen');
      // Diffusion abwählen, Vakuole bearbeiten
      await page.locator('#zkc5').uncheck();
      await expect(page.locator('#zkGo')).toHaveText('4 Karten übernehmen');
      await page.locator('#zkh3').fill('Speichert Wasser und Stoffe');
      await page.locator('#zkGo').click();
      await expect(page.locator('#sheetTitle')).toHaveText('Karteikarten Deutsch');

      let st = await gespeichert(page);
      let neu = st.karten.filter((k) => k.id !== 'alt' && k.fachId === 'f2');
      expect(neu.map((k) => k.vorne).sort()).toEqual(['Mitochondrien', 'Osmose', 'Ribosom', 'Vakuole']);
      for (const k of neu) {
        expect(k.pruefungId).toBe('p2');
        expect(k.box).toBe(1);
      }
      expect(neu.find((k) => k.vorne === 'Vakuole').hinten).toBe('Speichert Wasser und Stoffe');
      expect(st.karten.filter((k) => k.vorne === 'Zellkern')).toHaveLength(1);

      // Nochmal vorschlagen: nur Diffusion ist neu, der Rest doppelt
      await page.locator('#sheet [data-close]').click();
      await page.locator('[data-zettel="zb"]').click();
      await page.locator('[data-zkarten="zb"]').click();
      await expect(page.locator('#zkl [data-zk]:disabled')).toHaveCount(5);
      await expect(page.locator('#zkGo')).toHaveText('1 Karte übernehmen');
      // Auch wenn man eine Vorderseite auf ein Duplikat ändert, entsteht keine doppelte Karte
      await page.locator('#zkv5').fill('osmose');
      await page.locator('#zkGo').click();
      await expect(page.locator('#sheetTitle')).toHaveText('Karteikarten Deutsch');
      st = await gespeichert(page);
      expect(st.karten.filter((k) => k.fachId === 'f2')).toHaveLength(5);
    });

  });

  test.describe('Lernzettel ohne passende Stellen', () => {
    const s2 = seedBasis();
    s2.zettel[0].md = 'Nur Text ohne Struktur.\n\n- einfacher Stichpunkt';
    test.use({ seed: s2 });

    test('zeigt die Regeln als Hinweis', async ({ page }) => {
      await oeffne(page, 'lernen');
      await page.locator('[data-zettel="z1"]').click();
      await page.locator('[data-zkarten="z1"]').click();
      await expect(page.locator('#sheet .zkregeln')).toBeVisible();
      await expect(page.locator('#zkGo')).toHaveCount(0);
      await page.locator('#sheet [data-zettel="z1"]').click();
      await expect(page.locator('#sheet .zettel')).toContainText('Nur Text');
    });
  });

  test.describe('Barrierefreiheit', () => {
    const s3 = seedKarten(VOKABELN.map((k, i) => (i < 2 ? { ...k, fehl: 2 + i, serie: i } : k)));
    s3.zettel[0].md = '- **Zähler**: oben\n- **Nenner**: unten';
    test.use({ seed: s3 });
    const axe = async (page, sel) => {
      const b = new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).disableRules(['heading-order']);
      const r = await (sel ? b.include(sel) : b).analyze();
      return r.violations.filter((v) => ['serious', 'critical'].includes(v.impact)).map((v) => v.id + ': ' + v.nodes.map((n) => n.target.join(' ')).slice(0, 3).join(' | '));
    };

    test('Lernen mit Fehlerheft, Quiz und Kartenvorschlägen ohne schwere Verstöße', async ({ page }) => {
      await oeffne(page, 'lernen');
      await expect(page.locator('.fheft .row')).toHaveCount(2);
      expect(await axe(page)).toEqual([]);
      await page.locator('[data-quiz="f3"]').click();
      await page.keyboard.press('1');
      await expect(page.locator('#qzNext')).toBeVisible();
      await page.waitForTimeout(400);
      expect(await axe(page, '#sheet')).toEqual([]);
      await page.locator('#sheet [data-close]').first().click();
      await page.locator('[data-zettel="z1"]').click();
      await page.locator('[data-zkarten="z1"]').click();
      await expect(page.locator('#zkl .zk')).toHaveCount(2);
      await page.locator('#zkc1').uncheck();
      await page.waitForTimeout(400);
      expect(await axe(page, '#sheet')).toEqual([]);
    });
  });
});
