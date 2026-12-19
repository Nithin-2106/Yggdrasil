import { defineConfig, devices } from '@playwright/test'

// End-to-end tests: the real app and API against an in-memory database, with
// AniList, TMDB and the image hosts stubbed in the browser (e2e/fixtures).
// Run with `npm run test:e2e`; see "End-to-end tests" in the root README.
const PORT = Number(process.env.E2E_PORT || 5199)
const baseURL = `http://127.0.0.1:${PORT}`
const CI = !!process.env.CI

export default defineConfig({
  testDir: './e2e',
  outputDir: './test-results',
  timeout: 60_000,
  expect: { timeout: 10_000 },
  fullyParallel: true,
  forbidOnly: CI,
  retries: CI ? 1 : 0,
  workers: CI ? 2 : undefined,
  reporter: CI ? [['list'], ['html', { open: 'never' }], ['github']] : [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL,
    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
    // The offline service worker would answer requests the stubs should see
    // (and isn't registered by the dev server anyway).
    serviceWorkers: 'block',
    // Skips the landing page's transitions and the spotlight's auto-rotation.
    reducedMotion: 'reduce',
    locale: 'en-GB',
    timezoneId: 'Europe/London',
  },
  projects: [
    {
      name: 'desktop',
      use: { ...devices['Desktop Chrome'], viewport: { width: 1280, height: 800 } },
      testIgnore: /mobile\.spec\.js/,
    },
    {
      name: 'mobile',
      use: { ...devices['Pixel 5'], viewport: { width: 375, height: 812 } }, // a phone: touch, mobile UA, isMobile
      testMatch: /mobile\.spec\.js/,
    },
  ],
  webServer: {
    command: 'node e2e/server.mjs',
    url: `${baseURL}/api/auth/config`,
    reuseExistingServer: !CI,
    timeout: 120_000,
    stdout: 'pipe',
    stderr: 'pipe',
  },
})
