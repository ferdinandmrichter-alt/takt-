# Tests

Playwright-Tests für Takt (Smoke, Barrierefreiheit, XSS, Kernabläufe, Schulsuche). Sie laufen nur im lokalen Modus, Supabase wird nie angesprochen.

```sh
cd tests && npm ci && npx playwright install chromium && npx playwright test
```

Der Testserver startet automatisch (`python3 -m http.server 8802` im Repo-Ordner, anderer Port mit `PORT=...`). Eigenes Chromium nutzen: `PW_CHROMIUM_PATH=/pfad/zu/chromium npx playwright test`.
