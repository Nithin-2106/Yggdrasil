// The `test` every spec imports: Playwright's, plus
// - stubs for AniList / TMDB / MangaUpdates / image hosts on every context,
// - a unique client IP per test (cookie read by e2e/server.mjs), so the API's
//   per-network rate limits never couple tests together,
// - a console watchdog: an uncaught page error or console.error fails the
//   test unless it matches IGNORED_CONSOLE or the test's own `allowConsole`,
// - `account` / `signedIn`: a fresh registered user per test.
import { test as base, expect } from '@playwright/test'
import { randomBytes, randomUUID } from 'node:crypto'
import { installStubs } from './stubs.js'

// Console errors that are expected and harmless in this setup.
const IGNORED_CONSOLE = [
  // Chromium logs every 4xx response as a console error. The tests that
  // provoke one (wrong password, wrong code) check the message on screen
  // instead. A 5xx is still a failure.
  /^Failed to load resource: the server responded with a status of 4\d\d/,
]

const byte = () => randomBytes(1)[0] % 254 + 1
const uniqueIp = () => `10.${byte()}.${byte()}.${byte()}`

export const test = base.extend({
  clientIp: async ({}, use) => { // eslint-disable-line no-empty-pattern
    await use(uniqueIp())
  },

  stubLog: async ({}, use) => { // eslint-disable-line no-empty-pattern
    await use({ blocked: [], missingFields: new Set() })
  },

  context: async ({ context, baseURL, clientIp, stubLog }, use, testInfo) => {
    await context.addCookies([{ name: 'e2e_ip', value: clientIp, url: baseURL }])
    await installStubs(context, stubLog)
    // The dashboards draw random pages and picks; a seeded Math.random makes
    // every run see the same ones.
    await context.addInitScript(() => {
      let seed = 0x2f6b3a1
      Math.random = () => {
        seed = (seed + 0x6d2b79f5) | 0
        let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296
      }
    })
    await use(context)
    // A request to a real service, or an AniList field the fake doesn't
    // know, means the stubs need extending (fixtures/anilistData.js, tmdb.js).
    if (testInfo.status === testInfo.expectedStatus) {
      expect(stubLog.blocked, 'requests to the internet that no stub answered').toEqual([])
      expect([...stubLog.missingFields], 'AniList fields the fake catalogue lacks').toEqual([])
    }
  },

  // Tests that expect a particular console error push a RegExp here.
  allowConsole: async ({}, use) => { // eslint-disable-line no-empty-pattern
    await use([])
  },

  page: async ({ page, allowConsole }, use, testInfo) => {
    const problems = []
    page.on('pageerror', err => problems.push(err.message))
    page.on('console', msg => { if (msg.type() === 'error') problems.push(msg.text()) })
    await use(page)
    const allowed = [...IGNORED_CONSOLE, ...allowConsole]
    const real = problems.filter(p => !allowed.some(re => re.test(p)))
    if (testInfo.status === testInfo.expectedStatus)
      expect(real, 'uncaught page errors or console.error calls during the test').toEqual([])
  },

  // A brand-new account, created through the real sign-up API (register →
  // emailed code → verify). Not signed in anywhere yet.
  account: async ({ request, baseURL, clientIp }, use) => {
    const id = randomUUID().slice(0, 8)
    const account = { username: `Rune ${id}`, email: `rune-${id}@example.test`, password: `pass-${id}-word` }
    const headers = { 'x-forwarded-for': clientIp }
    const reg = await request.post(`${baseURL}/api/auth/register`, { data: account, headers })
    expect(reg.ok(), await reg.text()).toBeTruthy()
    const { signupToken } = await reg.json()
    const code = await readCode(request, baseURL, account.email)
    const ver = await request.post(`${baseURL}/api/auth/verify-email`, { data: { email: account.email, code, token: signupToken }, headers })
    expect(ver.status(), await ver.text()).toBe(201)
    const { token, user } = await ver.json()
    await use({ ...account, token, user })
  },

  // `account`, signed in in the browser before the first page loads.
  signedIn: async ({ context, account }, use) => {
    await context.addInitScript(({ token, user }) => {
      // Once per tab, so signing out during the test sticks.
      if (sessionStorage.getItem('e2e:seeded')) return
      sessionStorage.setItem('e2e:seeded', '1')
      localStorage.setItem('mimir_token', token)
      localStorage.setItem('ygg:user', JSON.stringify(user))
    }, { token: account.token, user: account.user })
    await use(account)
  },
})

/** The last code the (fake) mail service received for `email`. */
export async function readCode(request, baseURL, email, { after = 0 } = {}) {
  let code
  await expect.poll(async () => {
    const res = await request.get(`${baseURL}/__e2e/code?email=${encodeURIComponent(email)}`)
    if (!res.ok()) return null
    const body = await res.json()
    code = body.at > after ? body.code : null
    return code
  }, { message: `no code emailed to ${email}` }).toMatch(/^\d{6}$/)
  return code
}

/** Every <img> matched by `locator` has finished loading a real image. */
export async function expectImagesLoaded(locator, { min = 1 } = {}) {
  await expect.poll(async () => locator.evaluateAll(imgs => imgs.filter(i => i.complete && i.naturalWidth > 0).length),
    { message: 'images to load' }).toBeGreaterThanOrEqual(min)
}

export { expect }
