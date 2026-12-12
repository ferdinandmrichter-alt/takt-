// Takt-Wächter: prüft die Live-Seite. Aufruf: node waechter/pruefen.cjs [URL]
// Gibt eine Liste von Problemen als JSON aus (leere Liste = alles in Ordnung). Exit-Code 1 bei Problemen.
const { chromium } = require("playwright");
(async () => {

const BASIS = (process.argv[2] || "https://ferdinandmrichter-alt.github.io/takt-/").replace(/\/?$/, "/");
const probleme = [];
const problem = (bereich, text) => probleme.push({ bereich, text });

async function holen(url, opts) {
  try { const r = await fetch(url, opts); return { ok: r.ok, status: r.status, text: await r.text() }; }
  catch (e) { return { ok: false, status: 0, text: String(e) }; }
}

// 1) Seite und Dateien erreichbar
const seite = await holen(BASIS);
if (!seite.ok) problem("seite", `Startseite lädt nicht (HTTP ${seite.status}).`);
for (const datei of ["config.js", "vendor/supabase.js", "manifest.webmanifest", "icon.svg", "fonts/instrument-sans-400.woff2"]) {
  const r = await holen(BASIS + datei, { method: "HEAD" });
  if (!r.ok) problem("dateien", `${datei} fehlt (HTTP ${r.status}).`);
}

// 2) config.js lesbar, Supabase erreichbar
const cfgText = (await holen(BASIS + "config.js")).text;
let cfg = null;
try { const window = {}; new Function("window", cfgText)(window); cfg = window.TAKT_CONFIG; } catch (e) { problem("config", "config.js hat einen Syntaxfehler: " + e.message); }
if (cfg) {
  if (!cfg.supabaseUrl || !cfg.supabaseKey) problem("config", "Supabase-Adresse oder -Schlüssel fehlt in config.js.");
  else {
    const s = await holen(cfg.supabaseUrl + "/auth/v1/settings", { headers: { apikey: cfg.supabaseKey } });
    if (!s.ok) problem("supabase", `Supabase-Anmeldedienst antwortet nicht (HTTP ${s.status}). Projekt evtl. pausiert.`);
    else {
      try {
        const j = JSON.parse(s.text);
        if (cfg.nurEinladung === false && j.disable_signup) problem("supabase", "config.js erlaubt Registrierung, aber in Supabase ist 'Allow new users to sign up' aus. Nur Ferdinand kann das umstellen.");
      } catch {}
    }
    const r = await holen(cfg.supabaseUrl + "/rest/v1/", { headers: { apikey: cfg.supabaseKey } });
    if (r.status >= 500 || r.status === 0) problem("supabase", `Supabase-Datenbank antwortet nicht (HTTP ${r.status}).`);
  }
  const b = cfg.betreiber || {};
  if (cfg.nurEinladung === false && !(b.name && b.anschrift && b.email)) problem("rechtliches", "Seite ist öffentlich, aber Betreiber-Angaben fürs Impressum fehlen in config.js. Nur Ferdinand kann sie liefern.");
}

// 3) Browser: Konsole, Login, Datenschutz/Impressum, Handy und Computer
const browser = await chromium.launch();
for (const [name, viewport] of [["Computer", { width: 1280, height: 800 }], ["Handy", { width: 390, height: 844 }]]) {
  const ctx = await browser.newContext({ viewport, locale: "de-DE" });
  const page = await ctx.newPage();
  const fehler = [];
  page.on("console", m => { if (m.type() === "error") fehler.push(m.text()); });
  page.on("pageerror", e => fehler.push("JS-Fehler: " + e.message));
  page.on("requestfailed", r => { if (r.url().startsWith(BASIS)) fehler.push("Nicht geladen: " + r.url().replace(BASIS, "")); });
  page.on("response", r => { if (r.url().startsWith(BASIS) && r.status() >= 400) fehler.push(`HTTP ${r.status()}: ${r.url().replace(BASIS, "")}`); });
  try {
    await page.goto(BASIS, { waitUntil: "networkidle", timeout: 30000 });
    await page.waitForTimeout(1500);
    const text = await page.locator("body").innerText();
    if (text.trim().length < 50) problem("seite", `${name}: Seite bleibt leer.`);
    if (/Keine Verbindung/.test(text)) problem("seite", `${name}: Seite zeigt 'Keine Verbindung'.`);
    if (!(await page.locator('a[href="#datenschutz"]').count())) problem("rechtliches", `${name}: Kein Link zum Datenschutz auf der Seite.`);
    for (const ziel of ["konto", "datenschutz"].concat(cfg?.betreiber?.name ? ["impressum"] : [])) {
      await page.goto(BASIS + "#" + ziel, { waitUntil: "networkidle" });
      await page.waitForTimeout(800);
      const t = await page.locator("main, body").first().innerText();
      if (ziel === "konto" && !(await page.locator('input[type="password"]').count())) problem("login", `${name}: Anmeldeseite (#konto) zeigt kein Passwortfeld.`);
      if (ziel !== "konto" && t.trim().length < 200) problem("rechtliches", `${name}: Seite #${ziel} ist leer oder kaputt.`);
    }
  } catch (e) { problem("seite", `${name}: Seite nicht prüfbar: ${e.message.split("\n")[0]}`); }
  const einzigartig = [...new Set(fehler)].slice(0, 10);
  if (einzigartig.length) problem("konsole", `${name}: Fehler in der Konsole: ` + einzigartig.join(" | "));
  await ctx.close();
}
await browser.close();

console.log(JSON.stringify({ url: BASIS, zeit: new Date().toISOString(), probleme }, null, 2));
process.exit(probleme.length ? 1 : 0);
})();
