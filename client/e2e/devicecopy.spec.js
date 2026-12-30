import { test, expect } from './fixtures/test.js'

// A second visit shows this device's copy of your list while the server is asked
const REALMS = [
  { realm: 'alfheim', api: 'anime', id: 'anilistId', status: 'Watching' },
  { realm: 'valhalla', api: 'manga', id: 'anilistId', status: 'Reading', type: 'Manga' },
  { realm: 'midgard', api: 'drama', id: 'tmdbId', status: 'Watching', type: 'Kdrama' },
]
for (const { realm, api, ...entry } of REALMS) {
  test(`${realm}: the kept list shows at once, and says so when the server fails`, async ({ page, request, baseURL, signedIn, allowConsole }) => {
    allowConsole.push(/status of 500|list load error|status code 500/)
    const { id, ...rest } = entry
    const add = (title, n) => request.post(`${baseURL}/api/media/${api}`, {
      headers: { Authorization: `Bearer ${signedIn.token}` }, data: { format: 'Series', title, [id]: n, ...rest },
    })
    expect((await add('Cowboy Bebop', 1004)).status()).toBe(201)
    const row = title => page.getByRole('main').getByRole('row').filter({ hasText: title }), note = page.getByText('Offline copy', { exact: false })
    await page.goto(`/${realm}?page=My+List`)
    await expect(row('Cowboy Bebop')).toBeVisible()
    await page.waitForTimeout(500) // the copy is written after the answer

    // Another device adds a title, and this one's request is slow
    expect((await add('Mob Psycho 100', 1005)).status()).toBe(201)
    let answer
    const held = new Promise(r => { answer = r })
    const lists = url => url.pathname === `/api/media/${api}` && !url.search
    await page.route(lists, async route => { await held; await route.continue() })
    await page.reload()
    await expect(row('Cowboy Bebop')).toBeVisible()
    await expect(row('Mob Psycho 100')).toHaveCount(0)
    await expect(note).toHaveCount(0)
    answer()
    await expect(row('Mob Psycho 100')).toBeVisible()

    // The server can't answer: the copy stays, and is called one
    await page.unroute(lists)
    await page.route(lists, route => route.fulfill({ status: 500, json: { message: 'no' } }))
    await page.reload()
    await expect(row('Cowboy Bebop')).toBeVisible()
    await expect(note).toBeVisible()
  })
}
