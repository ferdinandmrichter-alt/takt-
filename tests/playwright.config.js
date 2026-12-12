// @ts-check
const { defineConfig } = require('@playwright/test');

const PORT = Number(process.env.PORT || 8802);
const CI = !!process.env.CI;

// Lokal mit vorinstalliertem Chromium: PW_CHROMIUM_PATH=/opt/pw-browsers/chromium setzen,
// falls der zur gepinnten Playwright-Version passende Browser nicht installiert ist.
const launchOptions = process.env.PW_CHROMIUM_PATH ? { executablePath: process.env.PW_CHROMIUM_PATH } : {};

const ansicht = (name, width, height) => ({
  name,
  use: { browserName: 'chromium', viewport: { width, height }, launchOptions },
});

module.exports = defineConfig({
  testDir: './specs',
  timeout: 30_000,
  expect: { timeout: 5_000 },
  fullyParallel: true,
  forbidOnly: CI,
  retries: CI ? 1 : 0,
  reporter: CI ? [['list'], ['html', { open: 'never' }]] : [['list']],
  use: {
    baseURL: `http://127.0.0.1:${PORT}`,
    trace: 'off',
    locale: 'de-DE',
    timezoneId: 'Europe/Berlin',
    reducedMotion: 'reduce',
    serviceWorkers: 'block',
  },
  projects: [
    ansicht('handy', 390, 844),
    ansicht('computer', 1366, 850),
    ansicht('gross', 2560, 1440),
  ],
  webServer: {
    command: `python3 -m http.server ${PORT} --bind 127.0.0.1`,
    cwd: '..',
    url: `http://127.0.0.1:${PORT}/index.html`,
    reuseExistingServer: !CI,
    stdout: 'ignore',
    stderr: 'ignore',
    timeout: 20_000,
  },
});
