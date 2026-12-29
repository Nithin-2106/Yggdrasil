// The Dashboard, the same page in every realm.
import { test, expect } from './fixtures/test.js'
import { REALMS } from './fixtures/realms.js'

const API = { alfheim: 'anime', valhalla: 'manga', midgard: 'drama', jotunheim: 'screen' }
const TYPE = { valhalla: 'Manga', midgard: 'Kdrama' }

async function seed(request, baseURL, token, realm, entries) {
  const tmdb = realm.infoId > 70000
  for (const { id, ...e } of entries) {
    const res = await request.post(`${baseURL}/api/media/${API[realm.key]}`, {
      headers: { Authorization: `Bearer ${token}` },
      data: { type: TYPE[realm.key], format: 'Series', [tmdb ? 'tmdbId' : 'anilistId']: id, ...e },
    })
    expect(res.status(), await res.text()).toBe(201)
  }
}
const boxes = page => page.locator('.dv .ip-card h2, .dv-ten h2').evaluateAll(els => els.map(e => e.textContent.replace(/^[ᚠ-ᛪ]\s*/, '')))

for (const realm of REALMS) {
  const manga = realm.key === 'valhalla', unit = manga ? 'chapter' : 'episode', counter = `${unit}s`
  const now = `Currently ${realm.active.toLowerCase()}`
  const box = (page, name) => page.locator('.dv .ip-card').filter({ has: page.getByRole('heading', { level: 2, name, exact: true }) })

  test(`${realm.name}: the boxes come in the shared order, with your place under each title`, async ({ page, request, baseURL, signedIn }) => {
    await seed(request, baseURL, signedIn.token, realm, [
      { id: realm.infoId, title: realm.title, status: realm.active, rating: 9, [counter]: { current: 4, total: 26 } },
    ])
    await page.goto(realm.path)
    const mine = box(page, now)
    await expect(mine).toContainText(`${manga ? 'Ch' : 'Ep'} 4 of 26`)
    // (what you liked may have nothing left to recommend)
    await expect(box(page, 'Explore').getByRole('link').first()).toBeAttached()
    expect((await boxes(page)).filter(b => b !== 'Because you liked')).toEqual([
      'Trending now', manga ? 'New chapters' : 'This week', now, expect.stringMatching(/^Top 10 /), 'Recently released', 'Coming soon', 'Recently added', 'Explore',
    ])
    await expect(box(page, 'Recently added')).toContainText(realm.title)
    // One line of five to explore
    const finds = box(page, 'Explore').locator('.dv-finds > li')
    expect(await finds.count()).toBeLessThanOrEqual(5)
    expect(new Set(await finds.evaluateAll(els => els.map(e => Math.round(e.getBoundingClientRect().top)))).size).toBe(1)
    // Nothing adds from a card
    await expect(page.getByRole('main').getByRole('button', { name: /^(One more|Add .* to Plan)/ })).toHaveCount(0)
  })

  test(`${realm.name}: a trending title is told in full, and the box keeps its height`, async ({ page }) => {
    await page.goto(realm.path)
    const trending = box(page, 'Trending now'), told = trending.getByRole('article')
    // The slides have the first five, so the box goes on from the sixth
    const second = trending.getByRole('button', { name: /^7\. / })
    await expect(trending.getByRole('button', { name: /^6\. / })).toHaveAttribute('aria-pressed', 'true')
    const title = (await second.getAttribute('aria-label')).slice(3)
    await page.setViewportSize({ width: 390, height: 800 })
    const height = async () => Math.round((await trending.boundingBox()).height)
    const before = await height()
    await second.click()
    await expect(told.getByRole('heading', { level: 3 })).toHaveText(title)
    expect(await height()).toBe(before)
  })

  test(`${realm.name}: signed out it shows the catalogue and offers to sign in`, async ({ page }) => {
    await page.goto(realm.path)
    await expect(box(page, 'Trending now').getByRole('article')).toBeVisible()
    expect(await boxes(page)).toEqual(['Trending now', expect.stringMatching(/^Top 10 /), 'Recently released', 'Coming soon', 'Explore'])
    await page.getByRole('main').getByRole('link', { name: 'Sign in' }).click()
    await expect(page).toHaveURL(/\/profile$/)
  })

  test(`${realm.name}: when your list can't be loaded, the rest still shows and Try again brings it back`, async ({ page, request, baseURL, signedIn, allowConsole }) => {
    allowConsole.push(/status of 500|load|fetch|error/i)
    await seed(request, baseURL, signedIn.token, realm, [{ id: realm.infoId, title: realm.title, status: realm.active }])
    const list = new RegExp(`/api/media/${API[realm.key]}(\\?|$)`)
    await page.route(list, r => r.fulfill({ status: 500, body: '{}' }))
    await page.goto(realm.path)
    await expect(box(page, 'Trending now').getByRole('article')).toBeVisible()
    await expect(box(page, now)).toContainText('Couldn’t load your list', { timeout: 15000 })
    await page.unroute(list)
    await box(page, now).getByRole('button', { name: /^Try again/ }).click()
    await expect(box(page, now)).toContainText(realm.title)
  })
}
