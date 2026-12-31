import { test, expect } from './fixtures/test.js'

// Two entries straight through the API, so the test is about sorting only.
async function seed(request, baseURL, token, api, entries) {
  for (const e of entries) {
    const res = await request.post(`${baseURL}/api/media/${api}`, {
      headers: { Authorization: `Bearer ${token}` },
      data: { format: 'Series', status: 'Watching', ...e },
    })
    expect(res.status(), await res.text()).toBe(201)
  }
}

// The sort lives in the column headers: the active ones say their direction
// (and their place, with more than one) in their accessible name only.
const header = (page, name) => page.getByRole('main').getByRole('columnheader').getByRole('button', { name })
const titleOrder = async page => (await page.getByRole('main').getByRole('row').getByRole('link').allTextContents())
  .map(t => (t.includes('Cowboy Bebop') ? 'Cowboy Bebop' : t.includes('Mob Psycho 100') ? 'Mob Psycho 100' : null))
  .filter(Boolean)

test('My List: header clicks build a sort chain the headers show', async ({ page, request, baseURL, signedIn }) => {
  // Mob Psycho is added last, so the default order (newest added) puts it first
  await seed(request, baseURL, signedIn.token, 'anime', [
    { title: 'Cowboy Bebop', anilistId: 1004, year: 1998, rating: 7, episodes: { current: 26, total: 26 } },
    { title: 'Mob Psycho 100', anilistId: 1005, year: 2016, rating: 9, episodes: { current: 4, total: 12 } },
  ])
  await page.goto('/alfheim?page=My+List')
  const rows = page.getByRole('main').getByRole('row')
  await expect(rows.filter({ hasText: 'Cowboy Bebop' })).toBeVisible()
  await expect(rows.filter({ hasText: 'Mob Psycho 100' })).toBeVisible()

  // Opens on All, newest added first and no column sorted, with no "Sorted by" strip
  await expect(page.getByRole('group', { name: 'Filter by status' }).getByRole('button', { name: /^All\b/ })).toHaveAttribute('aria-pressed', 'true')
  await expect(header(page, /^Sort by Added/)).toBeVisible()
  await expect(page.getByText('Sorted by', { exact: true })).toHaveCount(0)
  expect(await titleOrder(page)).toEqual(['Mob Psycho 100', 'Cowboy Bebop'])

  // Two clicks in the same instant must build a two-level chain, even though
  // the URL behind it updates in a router transition (regression guard)
  await page.evaluate(() => {
    const btn = label => [...document.querySelectorAll('th button')].find(b => b.textContent.trim().startsWith(label))
    btn('Title').click()
    btn('Year').click()
  })
  await expect(header(page, /^Title: A → Z, sort level 1 of 2/)).toBeVisible()
  await expect(header(page, /^Year: newest first, sort level 2 of 2/)).toBeVisible()
  // No level numbers on the headers
  await expect(header(page, /^Title/)).toHaveText('Title')
  expect(await titleOrder(page)).toEqual(['Cowboy Bebop', 'Mob Psycho 100'])

  // Reset (in the Sort & filter sheet) goes back to the default order
  await page.getByRole('button', { name: 'Sort & filter (changed)' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Reset' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Close' }).click()
  await expect(header(page, /^Sort by Added/)).toBeVisible()
  await expect(header(page, /sort level/)).toHaveCount(0)
  expect(await titleOrder(page)).toEqual(['Mob Psycho 100', 'Cowboy Bebop'])
})

for (const { realm, api, id, type } of [
  { realm: 'alfheim', api: 'anime', id: 'anilistId' },
  { realm: 'valhalla', api: 'manga', id: 'anilistId', type: 'Manga' },
  { realm: 'midgard', api: 'drama', id: 'tmdbId', type: 'Kdrama' },
  { realm: 'jotunheim', api: 'screen', id: 'tmdbId' },
]) {
  test(`${realm}: a third click on a column stops sorting by it`, async ({ page, request, baseURL, signedIn }) => {
    const status = realm === 'valhalla' ? 'Reading' : 'Watching'
    await seed(request, baseURL, signedIn.token, api, [
      { title: 'Cowboy Bebop', [id]: 1004, year: 1998, status, type },
      { title: 'Mob Psycho 100', [id]: 1005, year: 2016, status, type },
    ])
    await page.goto(`/${realm}?page=My+List`)
    await expect(page.getByRole('main').getByRole('row').filter({ hasText: 'Cowboy Bebop' })).toBeVisible()

    // One click at a time, waiting for each. Unsorted is newest added first
    const steps = [
      [/^Title: A → Z\./, ['Cowboy Bebop', 'Mob Psycho 100']],
      [/^Title: Z → A\./, ['Mob Psycho 100', 'Cowboy Bebop']],
      [/^Sort by Title$/, ['Mob Psycho 100', 'Cowboy Bebop']],
    ]
    for (let i = 0; i < 4; i++) {
      await header(page, /^(Sort by Title|Title: )/).click()
      const [name, order] = steps[i % 3]
      await expect(header(page, name)).toBeVisible()
      expect(await titleOrder(page)).toEqual(order)
    }

    // Three quick clicks (faster than the URL settles) all count: from
    // A → Z to Z → A, unsorted, and A → Z again
    await page.evaluate(async () => {
      const btn = () => [...document.querySelectorAll('th button')].find(b => b.textContent.trim().startsWith('Title'))
      for (let i = 0; i < 3; i++) {
        btn().click()
        await new Promise(r => setTimeout(r, 30))
      }
    })
    await expect(header(page, /^Title: A → Z\./)).toBeVisible()
    expect(await titleOrder(page)).toEqual(['Cowboy Bebop', 'Mob Psycho 100'])
  })
}

// Same window, same parts, in every realm
for (const { realm, api, id, types, extra } of [
  { realm: 'alfheim', api: 'anime', id: 'anilistId', types: ['Series', 'Movie', 'OVA', 'Special'], extra: [{ format: 'Series' }, { format: 'Movie' }] },
  { realm: 'valhalla', api: 'manga', id: 'anilistId', types: ['Manga', 'Manhwa', 'Manhua'], extra: [{ type: 'Manga', status: 'Reading' }, { type: 'Manhwa', status: 'Reading' }] },
  { realm: 'midgard', api: 'drama', id: 'tmdbId', types: ['Korean', 'Chinese', 'Japanese'], extra: [{ type: 'Kdrama' }, { type: 'Cdrama' }] },
  { realm: 'jotunheim', api: 'screen', id: 'tmdbId', types: ['Series', 'Movie', 'Special'], extra: [{ format: 'Series' }, { format: 'Movie', tmdbKind: 'movie' }] },
]) {
  test(`${realm}: the Sort & filter window filters by type`, async ({ page, request, baseURL, signedIn }) => {
    await seed(request, baseURL, signedIn.token, api, [
      { title: 'Cowboy Bebop', [id]: 1004, ...extra[0] },
      { title: 'Mob Psycho 100', [id]: 1005, ...extra[1] },
    ])
    await page.goto(`/${realm}?page=My+List`)
    const rows = page.getByRole('main').getByRole('row')
    await expect(rows.filter({ hasText: 'Cowboy Bebop' })).toBeVisible()
    const open = page.getByRole('button', { name: 'Sort & filter' })
    await open.click()
    const sheet = page.getByRole('dialog', { name: 'Sort & filter' })
    await expect(sheet.getByRole('button', { name: /^Sort by Date Added$/ })).toBeFocused()
    const group = sheet.getByRole('group', { name: 'Type' })
    await expect(group.getByRole('button')).toHaveText(types.map(t => new RegExp(`^${t}`)))
    await group.getByRole('button', { name: types[0] }).click()
    await expect(group.getByRole('button', { name: types[0] })).toHaveAttribute('aria-pressed', 'false')
    await page.keyboard.press('Escape')
    await expect(sheet).toHaveCount(0)
    await expect(open).toBeFocused()
    await expect(rows.filter({ hasText: 'Mob Psycho 100' })).toBeVisible()
    await expect(rows.filter({ hasText: 'Cowboy Bebop' })).toHaveCount(0)
  })
}

for (const { realm, api, id, type } of [
  { realm: 'alfheim', api: 'anime', id: 'anilistId' },
  { realm: 'midgard', api: 'drama', id: 'tmdbId', type: 'Kdrama' },
  { realm: 'jotunheim', api: 'screen', id: 'tmdbId' },
]) {
  test(`${realm}: This Week's "See all" lists what you're watching and plan to`, async ({ page, request, baseURL, signedIn }) => {
    await seed(request, baseURL, signedIn.token, api, [
      { title: 'Cowboy Bebop', [id]: 1004, type },
      { title: 'Mob Psycho 100', [id]: 1005, type, status: 'Plan to Watch' },
      { title: 'Finished Show', [id]: 1006, type, status: 'Completed' },
    ])
    // The link's address (utils/listFilters); the section itself needs airing titles
    await page.goto(`/${realm}?page=My+List&status=Watching%2CPlan+to+Watch`)
    const rows = page.getByRole('main').getByRole('row')
    await expect(rows.filter({ hasText: 'Cowboy Bebop' })).toBeVisible()
    await expect(rows.filter({ hasText: 'Mob Psycho 100' })).toBeVisible()
    await expect(rows.filter({ hasText: 'Finished Show' })).toHaveCount(0)
    await page.getByRole('button', { name: /Show every status/ }).click()
    await expect(rows.filter({ hasText: 'Finished Show' })).toBeVisible()
  })
}

for (const { realm, path, api, id, status } of [
  { realm: 'Alfheim', path: '/alfheim', api: 'anime', id: 'anilistId', status: 'Watching' },
  { realm: 'Valhalla', path: '/valhalla', api: 'manga', id: 'anilistId', status: 'Reading' },
  { realm: 'Jotunheim', path: '/jotunheim', api: 'screen', id: 'tmdbId', status: 'Watching' },
]) {
  test(`${realm}: a long list draws more rows as you scroll, down to the last`, async ({ page, signedIn }) => {
    const entries = Array.from({ length: 150 }, (_, i) => ({
      _id: `long${i}`, title: `Long ${i + 1}`, [id]: 700000 + i, status, format: 'TV',
      createdAt: new Date(Date.UTC(2026, 0, 1) - i * 60000).toISOString(),
    }))
    await page.route(`**/api/media/${api}`, route => route.fulfill({ json: entries }))
    expect(signedIn.token).toBeTruthy()
    await page.goto(`${path}?page=My+List`)
    const rows = page.getByRole('main').locator('tbody tr')
    await expect(rows.first()).toContainText('Long 1')
    expect(await rows.count()).toBeLessThan(150)
    // The count above the list is of every title, not only the ones drawn
    await expect(page.getByRole('main').getByText(/\b150\b/).first()).toBeVisible()
    await expect(async () => {
      await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight))
      expect(await rows.count()).toBe(150)
    }).toPass({ timeout: 10000 })
    await expect(rows.last()).toContainText('Long 150')
  })
}

// The rows, the smart lists and the phone's menu, the same in every realm
for (const { realm, api, id, counter, type } of [
  { realm: 'alfheim', api: 'anime', id: 'anilistId', counter: 'episodes' },
  { realm: 'valhalla', api: 'manga', id: 'anilistId', counter: 'chapters', type: 'Manga' },
  { realm: 'midgard', api: 'drama', id: 'tmdbId', counter: 'episodes', type: 'Kdrama' },
  { realm: 'jotunheim', api: 'screen', id: 'tmdbId', counter: 'episodes' },
]) {
  const status = realm === 'valhalla' ? 'Reading' : 'Watching'
  const entries = [
    { title: 'Cowboy Bebop', [id]: 1004, type, status, rating: 9, [counter]: { current: 4, total: 26 } },
    { title: 'Mob Psycho 100', [id]: 1005, type, status: 'Completed', rating: 6, [counter]: { current: 12, total: 12 } },
  ]

  test(`${realm}: rows tell how often a title was watched, and nothing adds from them`, async ({ page, request, baseURL, signedIn }) => {
    const again = realm === 'valhalla' ? 'rereadCount' : 'rewatchCount'
    await seed(request, baseURL, signedIn.token, api, [entries[0], { ...entries[1], [again]: 2 }])
    await page.goto(`/${realm}?page=My+List`)
    const row = title => page.getByRole('main').getByRole('row').filter({ hasText: title })
    await expect(row('Cowboy Bebop')).toContainText('4 / 26')
    await expect(row('Cowboy Bebop')).toContainText('1×')
    await expect(row('Mob Psycho 100')).toContainText('3×')
    await expect(page.getByRole('button', { name: /^One more/ })).toHaveCount(0)
  })

  test(`${realm}: a smart list is made, shown and cleared; phones have it under More`, async ({ page, request, baseURL, signedIn }) => {
    await seed(request, baseURL, signedIn.token, api, entries)
    await page.goto(`/${realm}?page=My+List`)
    const rows = page.getByRole('main').getByRole('row')
    await expect(rows.filter({ hasText: 'Mob Psycho 100' })).toBeVisible()
    const trigger = page.getByRole('button', { name: 'Smart lists' })
    await trigger.click()
    await page.keyboard.press('Escape')
    await expect(page.getByRole('menu')).toHaveCount(0)
    await expect(trigger).toBeFocused()
    await trigger.click()
    await page.getByRole('menuitem', { name: /New smart list/ }).click()
    const dialog = page.getByRole('dialog')
    await dialog.getByRole('textbox').first().fill('On the go')
    await dialog.getByRole('button', { name: status, exact: true }).click()
    await dialog.getByRole('button', { name: /^(Save|Create)/ }).click()
    await expect(dialog).toHaveCount(0)
    await expect(rows.filter({ hasText: 'Cowboy Bebop' })).toBeVisible()
    await expect(rows.filter({ hasText: 'Mob Psycho 100' })).toHaveCount(0)
    await page.getByRole('button', { name: 'Clear', exact: true }).click()
    await expect(rows.filter({ hasText: 'Mob Psycho 100' })).toBeVisible()

    await page.setViewportSize({ width: 390, height: 800 })
    await expect(page.getByRole('main').getByRole('button', { name: 'Pick for me' })).toHaveCount(0)
    await page.getByRole('main').getByRole('button', { name: 'More', exact: true }).click()
    await expect(page.getByRole('menuitem', { name: /Pick for me/ })).toBeVisible()
    await expect(page.getByRole('menuitem', { name: /Find gaps/ })).toBeVisible()
    await page.getByRole('menuitemradio', { name: /On the go/ }).click()
    const cards = page.getByRole('main').getByRole('listitem')
    await expect(cards.filter({ hasText: 'Cowboy Bebop' })).toBeVisible()
    await expect(cards.filter({ hasText: 'Mob Psycho 100' })).toHaveCount(0)
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0)
  })
}

// One device has the form open while another changes the same title
for (const [path, api, entry, count = 'episodes', status = 'Watching'] of [
  ['/alfheim', 'anime', { format: 'Series', anilistId: 990001 }],
  ['/valhalla', 'manga', { type: 'Manga', format: 'Series', anilistId: 990001 }, 'chapters', 'Reading'],
  ['/midgard', 'drama', { type: 'Kdrama', format: 'Series', tmdbId: 990001, tmdbKind: 'tv' }],
  ['/jotunheim', 'screen', { format: 'Series', tmdbId: 990001, tmdbKind: 'tv' }],
]) test(`${path}: saving a score leaves another device’s progress alone`, async ({ page, request, baseURL, signedIn }) => {
  const headers = { Authorization: `Bearer ${signedIn.token}` }, title = 'Two Devices'
  const post = await request.post(`${baseURL}/api/media/${api}`, { headers, data: { ...entry, title, status, [count]: { current: 2, total: 16 } } })
  expect(post.status(), await post.text()).toBe(201)
  const made = await post.json()
  await page.goto(`${path}?page=My+List`)
  await page.getByRole('button', { name: `Edit ${title}` }).first().click()
  const dialog = page.getByRole('dialog')
  await dialog.getByRole('slider', { name: 'My score' }).fill('8')
  expect((await request.put(`${baseURL}/api/media/${api}/${made._id}`, { headers, data: { [count]: { current: 7, total: 16 } } })).ok()).toBe(true)
  // This one reads the list again with the form still open
  const again = page.waitForResponse(r => r.url().endsWith(`/api/media/${api}`) && r.request().method() === 'GET')
  await page.evaluate(realm => window.dispatchEvent(new CustomEvent('ygg:list-changed', { detail: { realm } })), api)
  await again
  await page.waitForTimeout(300)
  await dialog.getByRole('button', { name: 'Save changes' }).click()
  await expect(dialog).toBeHidden()
  const now = await (await request.get(`${baseURL}/api/media/${api}/${made._id}`, { headers })).json()
  expect(now).toMatchObject({ rating: 8, [count]: { current: 7 } })
})

// Another device adds the title while the form to add it is open here
for (const [path, api, id] of [['/alfheim', 'anime', 1001], ['/valhalla', 'manga', 5001], ['/midgard', 'drama', 70005], ['/jotunheim', 'screen', 70065]]) {
  test(`${path}: adding a title that is in the list already edits that one, with your changes on top`, async ({ page, request, baseURL, signedIn }) => {
    const headers = { Authorization: `Bearer ${signedIn.token}` }
    let theirs
    await page.route(`**/api/media/${api}`, async route => {
      if (route.request().method() === 'POST' && !theirs) {
        const made = await request.post(`${baseURL}/api/media/${api}`, { headers, data: { ...route.request().postDataJSON(), rating: 6, review: 'theirs' } })
        theirs = await made.json()
      }
      await route.fallback()
    })
    await page.goto(`${path}?page=Info&id=${id}`)
    await page.getByRole('button', { name: '+ Add to My List' }).click()
    const dialog = page.getByRole('dialog')
    await dialog.getByLabel('My thoughts').fill('mine')
    await dialog.getByRole('button', { name: 'Add to my list' }).click()
    await expect(dialog.getByRole('status')).toContainText('your changes are kept on top')
    await expect(dialog.getByRole('heading', { name: 'Edit my entry' })).toBeVisible()
    await expect(dialog.getByRole('slider', { name: 'My score' })).toHaveValue('6')
    await expect(dialog.getByLabel('My thoughts')).toHaveValue('mine')
    await dialog.getByRole('button', { name: 'Save changes' }).click()
    await expect(dialog).toBeHidden()
    const now = await (await request.get(`${baseURL}/api/media/${api}/${theirs._id}`, { headers })).json()
    expect(now).toMatchObject({ rating: 6, review: 'mine' })
  })
}
