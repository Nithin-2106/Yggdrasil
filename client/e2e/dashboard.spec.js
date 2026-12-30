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
      'Recently released', 'This week', now, expect.stringMatching(/^Top 10 /), 'Trending now', 'Most popular', 'Coming soon', 'Recently added', 'Explore',
    ])
    await expect(box(page, 'Recently added')).toContainText(realm.title)
    // Four to explore, which fill the narrow column down to its end
    const explore = box(page, 'Explore').locator('.dv-lines')
    await expect(explore.getByRole('link')).toHaveCount(4)
    const end = loc => loc.evaluate(el => Math.round(el.getBoundingClientRect().bottom))
    await expect.poll(async () => await end(page.locator('[data-box="popular"]')) - await end(explore.locator('li').last())).toBeLessThan(30)
    expect(await box(page, 'This week').getByRole('alert').count()).toBe(0)
    // Only Most popular adds from here, and it knows what you have
    const adds = scope => scope.getByRole('button', { name: /^(One more|Add .* to Plan)/ })
    const popular = box(page, 'Most popular')
    await popular.scrollIntoViewIfNeeded()
    await expect(adds(popular).first()).toBeVisible()
    expect(await adds(page.getByRole('main')).count()).toBe(await adds(popular).count())
    const first = await adds(popular).first().getAttribute('aria-label')
    await adds(popular).first().click()
    await expect(popular.getByRole('button', { name: first, exact: true })).toHaveCount(0)
    await expect(box(page, 'Recently added')).toContainText(first.replace(/^Add (.*) to Plan.*$/, '$1'))
  })

  test(`${realm.name}: the newest are told in full, one sliding after another, and the box keeps its height`, async ({ page }) => {
    await page.goto(realm.path)
    const recent = box(page, 'Recently released'), told = recent.getByRole('article')
    const names = recent.getByRole('button', { name: /^Show / }), second = names.nth(1)
    await expect(names.first()).toHaveAttribute('aria-pressed', 'true')
    const title = (await second.getAttribute('aria-label')).replace(/^Show /, '')
    await expect(told.locator('.dv-text')).toBeVisible()
    await page.setViewportSize({ width: 390, height: 800 })
    await expect(told.locator('.dv-text')).toBeHidden()
    const height = async () => Math.round((await recent.boundingBox()).height)
    // (once the page has settled in its new size)
    await page.evaluate(() => document.fonts.ready.then(() => true))
    await expect.poll(async () => { const h = await height(); await page.waitForTimeout(300); return h === await height() }).toBe(true)
    const before = await height()
    await second.click()
    await expect(told.getByRole('heading', { level: 3 })).toHaveText(title)
    expect(await height()).toBe(before)

    // No title is on both big displays
    const slides = await page.getByRole('region', { name: realm.spotlight }).locator('.ygg-hero-dot').evaluateAll(b => b.map(x => x.getAttribute('aria-label')))
    const shown = await names.evaluateAll(b => b.map(x => x.getAttribute('aria-label')))
    expect(shown.filter(t => slides.includes(t))).toEqual([])
    // On a phone the slides turn with the arrows in their corner
    const count = page.locator('.ygg-hero-count')
    const was = await count.textContent()
    await page.getByRole('button', { name: 'Next title' }).click()
    await expect(count).not.toHaveText(was)
  })

  test(`${realm.name}: signed out it shows the catalogue and offers to sign in`, async ({ page }) => {
    await page.goto(realm.path)
    await expect(box(page, 'Recently released').getByRole('article')).toBeVisible()
    expect(await boxes(page)).toEqual(['Recently released', expect.stringMatching(/^Top 10 /), 'Trending now', 'Most popular', 'Coming soon', 'Explore'])
    await page.getByRole('main').getByRole('link', { name: 'Sign in' }).click()
    await expect(page).toHaveURL(/\/profile$/)
  })

  test(`${realm.name}: when your list can't be loaded, the rest still shows and Try again brings it back`, async ({ page, request, baseURL, signedIn, allowConsole }) => {
    allowConsole.push(/status of 500|load|fetch|error/i)
    await seed(request, baseURL, signedIn.token, realm, [{ id: realm.infoId, title: realm.title, status: realm.active }])
    const list = new RegExp(`/api/media/${API[realm.key]}(\\?|$)`)
    await page.route(list, r => r.fulfill({ status: 500, body: '{}' }))
    await page.goto(realm.path)
    await expect(box(page, 'Recently released').getByRole('article')).toBeVisible()
    await expect(box(page, now)).toContainText('Couldn’t load your list', { timeout: 15000 })
    await page.unroute(list)
    await box(page, now).getByRole('button', { name: /^Try again/ }).click()
    await expect(box(page, now)).toContainText(realm.title)
  })
}

test('Alfheim: This week shows the episodes of what you follow', async ({ page, request, baseURL, signedIn }) => {
  await seed(request, baseURL, signedIn.token, REALMS.find(r => r.key === 'alfheim'), [{ id: 1002, title: 'An airing one', status: 'Watching' }])
  await page.goto('/alfheim')
  const week = page.locator('[data-box="week"]')
  // Opened on today; the days run from Monday to Sunday
  const days = week.getByRole('group', { name: 'Day' }).getByRole('button')
  await expect(days).toHaveText([/^Mon/, /^Tue/, /^Wed/, /^Thu/, /^Fri/, /^Sat/, /^Sun/])
  await expect(days.and(page.locator('[aria-pressed="true"]'))).toHaveAccessibleName(/today: 1/)
  await expect(week.getByRole('link', { name: /An airing one.*Episode 4/ })).toBeVisible()
  const none = days.and(page.getByRole('button', { name: /: nothing/ })).first(), name = (await none.getAttribute('aria-label')).split(':')[0]
  await none.click()
  await expect(week.getByRole('listitem').filter({ has: page.getByRole('heading', { name }) }).getByText('Nothing of yours.')).toBeVisible()
  await expect(week.getByRole('alert')).toHaveCount(0)
})
