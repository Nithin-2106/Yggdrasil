// Your own pages, fed by every realm: Chronicle, Oracle, Profile, Analytics,
// Account and Year in Review.
import { test, expect } from './fixtures/test.js'

async function add(request, baseURL, token, realm, entry) {
  const res = await request.post(`${baseURL}/api/media/${realm}`, { headers: { Authorization: `Bearer ${token}` }, data: { format: 'Series', ...entry } })
  expect(res.status(), await res.text()).toBe(201)
}
async function seed(request, baseURL, token) {
  const genres = ['Action', 'Drama', 'Mystery']
  for (const [realm, e] of [
    ['anime', { title: 'Cowboy Bebop', anilistId: 1004, status: 'Completed', rating: 9, genres, episodes: { current: 26, total: 26 } }],
    ['anime', { title: 'Mob Psycho 100', anilistId: 1005, status: 'Watching', rating: 8, genres, episodes: { current: 4, total: 12 } }],
    ['manga', { title: 'Berserk', anilistId: 5001, type: 'Manga', status: 'Reading', rating: 10, genres, chapters: { current: 5, total: 40 } }],
    ['drama', { title: 'Signal', tmdbId: 70005, type: 'Kdrama', status: 'Completed', rating: 9, genres: ['Drama', 'Mystery'], episodes: { current: 16, total: 16 } }],
    ['screen', { title: 'Breaking Bad', tmdbId: 70065, status: 'Completed', rating: 9, genres: ['Drama'], episodes: { current: 62, total: 62 } }],
  ]) await add(request, baseURL, token, realm, e)
}
const noSideways = page => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)

test('Chronicle: the year wheel, the story, realms and removing a line', async ({ page, request, baseURL, signedIn }) => {
  await seed(request, baseURL, signedIn.token)
  await page.goto('/history') // the page it replaced
  await expect(page).toHaveURL(/\/chronicle$/)
  await expect(page.getByRole('heading', { name: 'Chronicle', level: 1 })).toBeVisible()

  const wheel = page.getByRole('slider')
  await expect(wheel).toHaveAttribute('aria-valuetext', /108 episodes and 5 chapters/)
  await wheel.focus()
  await page.keyboard.press('ArrowLeft')
  // (1 January has no day before it in its year)
  const firstDay = await wheel.getAttribute('aria-valuemax') === '1'
  await expect(wheel).toHaveAttribute('aria-valuetext', firstDay ? /108 episodes/ : /Nothing logged/)
  await page.keyboard.press('End')
  await page.getByRole('button', { name: 'Open this day' }).click()
  await expect(page.locator('.ch-date').first()).toBeFocused()

  const story = page.getByRole('tabpanel')
  await expect(story.getByRole('link', { name: 'Berserk' })).toBeVisible()
  await page.getByRole('radio', { name: 'Alfheim' }).click()
  await expect(story.getByRole('link', { name: 'Berserk' })).toHaveCount(0)

  const line = 'Remove “Watched episodes 1–4” for Mob Psycho 100'
  await expect(story.getByRole('button', { name: line })).toHaveCount(0) // until you tidy
  await story.getByRole('button', { name: 'Edit' }).click()
  await story.getByRole('button', { name: line }).click()
  await story.getByRole('button', { name: 'Press again to remove this line' }).click()
  await expect(story.getByText('Watched episodes 1–4')).toHaveCount(0)
  await expect(wheel).toHaveAttribute('aria-valuetext', /26 episodes/)

  await page.getByRole('tab', { name: 'Finished' }).click()
  await expect(page.getByRole('heading', { name: 'Finished this year' })).toBeVisible()
  await expect(story.getByRole('link', { name: 'Cowboy Bebop' })).toBeVisible()
  await expect(story.getByRole('link', { name: 'Mob Psycho 100' })).toHaveCount(0)
  await page.getByRole('tab', { name: 'Longest companions' }).click()
  await expect(story.getByRole('row', { name: /Cowboy Bebop.*26 episodes.*Finished/ })).toBeVisible()
  await page.getByRole('tab', { name: 'Day by day' }).click()

  await page.setViewportSize({ width: 375, height: 812 })
  expect(await noSideways(page)).toBeLessThanOrEqual(0)
})

test('Chronicle: earlier years, and the way back up', async ({ page, signedIn: _ }) => {
  // A line a day for two and a half years, in pages of 500
  const events = Array.from({ length: 900 }, (_, i) => ({
    _id: String(i).padStart(24, '0'), realm: 'anime', entryId: 'a'.repeat(24), externalId: 1004, title: 'Cowboy Bebop', coverImage: '',
    kind: 'progress', from: 0, to: 1, at: new Date(Date.now() - i * 86400000).toISOString(),
  }))
  await page.route(/\/api\/account\/history\?/, route => {
    const before = new URL(route.request().url()).searchParams.get('before')
    const rest = events.filter(e => !before || e.at < before)
    return route.fulfill({ json: { events: rest.slice(0, 500), more: rest.length > 500, ...(before ? {} : { first: events.at(-1).at }) } })
  })
  const year = new Date().getFullYear()
  await page.goto('/chronicle')
  const shown = page.getByRole('group', { name: 'Year' }).getByRole('heading')
  await expect(shown).toHaveText(String(year))
  await expect(page.getByRole('button', { name: `Nothing for ${year + 1}` })).toBeVisible()
  // This day, also in the year before last, which isn't loaded
  const leapDay = new Date().getMonth() === 1 && new Date().getDate() === 29
  if (!leapDay) await expect(page.locator('.ch-past > li')).toHaveCount(2)

  await page.getByRole('button', { name: `Show ${year - 1}` }).click()
  await expect(shown).toHaveText(String(year - 1))
  await expect(page).toHaveURL(new RegExp(`year=${year - 1}$`))
  const days = new Date(year - 1, 1, 29).getMonth() === 1 ? 366 : 365
  await expect(page.locator('.ch-words')).toContainText(`In ${year - 1} you kept your story going on ${days} days`)
  await page.reload()
  await expect(shown).toHaveText(String(year - 1))
  await page.getByRole('slider').focus()
  await page.keyboard.press('Home')
  await page.getByRole('button', { name: 'Open this day' }).click()
  await expect(page.locator(`#day-${year - 1}-01-01`)).toBeFocused()

  // It opened its month; the foot of the year's first leads to the year before
  await expect(page.getByRole('heading', { name: `January ${year - 1}`, exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Show February' }).click()
  await page.getByRole('button', { name: 'Read January' }).click()
  const up = page.getByRole('button', { name: 'Back to top' })
  await page.getByRole('button', { name: `Go back to ${year - 2}` }).click()
  await expect(shown).toHaveText(String(year - 2))
  await expect(shown).toBeInViewport()
  await expect(up).toHaveCount(0) // hidden near the top
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight))
  await up.click()
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0)
})

test('Year in Review tells of a year with episodes and nothing finished', async ({ page, signedIn: _ }) => {
  const year = new Date().getFullYear() - 1
  const events = [5, 4].map(d => ({
    _id: String(d).padStart(24, '0'), realm: 'anime', entryId: 'a'.repeat(24), externalId: 1004, title: 'Cowboy Bebop', coverImage: '',
    kind: 'progress', from: d, to: d + 1, at: new Date(year, 5, d, 12).toISOString(),
  }))
  await page.route(/\/api\/account\/history\?/, route => route.fulfill({ json: { events, more: false, first: events[1].at } }))
  await page.goto(`/review?year=${year}`)
  await expect(page.locator('.yr-words')).toContainText(`2 days of ${year} have a story`)
  await expect(page.locator('.hs-sums')).toContainText('episodes')
})

test('Oracle: picks can be asked for again and hidden; realms switch', async ({ page, request, baseURL, signedIn }) => {
  await seed(request, baseURL, signedIn.token)
  await page.goto('/for-you') // one of the two pages it replaced
  await expect(page).toHaveURL(/\/oracle$/)
  await expect(page.locator('.or-words')).toContainText('You ')

  // The one over the well: another, or never again. The buttons hold still
  const shown = page.locator('.or-told h2')
  await expect(shown).toBeVisible()
  const title = await shown.innerText(), ask = page.getByRole('button', { name: 'Ask again' }), top = async () => Math.round((await ask.boundingBox()).y)
  const before = await top()
  await ask.click()
  await expect(shown).not.toHaveText(title)
  expect(await top()).toBe(before)
  const second = await shown.innerText()
  await page.locator('.or-told').getByRole('button', { name: /^Don’t suggest/ }).click()
  await expect(shown).not.toHaveText(second)
  await expect(page.getByRole('button', { name: 'Undo' })).toHaveCount(0)
  await expect(page.getByRole('main').getByRole('button', { name: /^Add |^Plan to/ })).toHaveCount(0)

  // The rest of the picks have a × of their own
  const rest = page.locator('.or-grid li'), next = await rest.first().locator('.or-name').innerText()
  await rest.first().getByRole('button', { name: `Don’t suggest ${next} again` }).click()
  await expect(rest.filter({ hasText: next })).toHaveCount(0)

  // Two quick taps: the last one counts, even before the first has opened
  await page.getByRole('tablist').evaluate(bar => { bar.children[1].click(); bar.children[0].click() })
  await page.waitForTimeout(300)
  await expect(page.getByRole('tab', { name: 'What comes next' })).toHaveAttribute('aria-selected', 'true')

  // Each tab is in the address, so a reload opens it again
  await page.getByRole('tab', { name: 'Your taste' }).click()
  await expect(page.getByRole('link', { name: /^Mystery: you average/ })).toBeVisible()
  await page.getByRole('tab', { name: 'You and the crowd' }).click()
  await expect(page).toHaveURL(/tab=crowd/)
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Every rating side by side' })).toBeVisible()
  await page.getByRole('tab', { name: 'People you trust' }).click()
  await expect(page.getByRole('heading', { name: 'Actors' })).toBeVisible()

  await page.getByRole('radio', { name: 'Valhalla' }).click()
  await expect(page.locator('.or-told')).toContainText('Manga')
  await expect(page.getByRole('heading', { name: 'Actors' })).toHaveCount(0)
  await page.getByRole('radio', { name: 'Jotunheim' }).click()
  await expect(page.locator('.or-told')).toContainText('Series & movies')

  await page.setViewportSize({ width: 375, height: 812 })
  for (const name of ['Next', 'Taste', 'People', 'Crowd']) {
    await page.getByRole('tab', { name }).click()
    expect(await noSideways(page)).toBeLessThanOrEqual(0)
  }
})

test('Profile: your numbers, what is under way, your Top 10s and signing out twice-tapped', async ({ page, request, baseURL, signedIn }) => {
  await seed(request, baseURL, signedIn.token)
  const headers = { Authorization: `Bearer ${signedIn.token}` }
  await request.get(`${baseURL}/api/animetop10/list`, { headers }) // sets out its ten empty places
  const put = await request.put(`${baseURL}/api/animetop10/1`, { headers, data: { title: 'Cowboy Bebop', anilistId: 1004 } })
  expect(put.ok(), await put.text()).toBe(true)
  await page.goto('/profile')
  await expect(page.locator('.hs-words')).toHaveText(/^Gathering stories in four realms since \w+ \d{4}\.$/)
  await expect(page.locator('.hs-sums')).toHaveText(/5titles gathered3finished2under way0planned9\.0your average score/)
  await expect(page.getByRole('link', { name: 'Your public page' })).toHaveCount(0) // not shared yet
  await expect(page.getByRole('link', { name: 'Enter Alfheim, anime, 2 titles' })).toHaveAttribute('href', '/alfheim')
  const now = page.getByRole('region', { name: 'In the middle of' })
  await expect(now.getByRole('listitem')).toHaveCount(2)
  await expect(now).toContainText('Episode 4 of 12')
  const lately = page.getByRole('region', { name: 'Lately' })
  await expect(lately.getByRole('listitem')).toHaveCount(5)
  await expect(lately).toContainText('Read chapters 1–5')

  const best = page.getByRole('region', { name: 'Your Top 10s' })
  await expect(best.getByRole('link', { name: /Cowboy Bebop/ })).toHaveAttribute('href', /^\/alfheim\?/)
  await best.getByRole('radio', { name: 'Midgard' }).click()
  await best.getByRole('radio', { name: 'Japanese' }).click()
  await expect(best).toContainText('No Japanese Top 10 here yet.')
  const out = page.getByRole('button', { name: 'Sign out', exact: true })
  await out.click()
  await expect(page.getByRole('button', { name: 'Tap again to sign out' })).toBeVisible()
  await expect(out).toBeVisible({ timeout: 6000 }) // lets go by itself
  await page.setViewportSize({ width: 375, height: 812 })
  expect(await noSideways(page)).toBeLessThanOrEqual(0)
})

test('Public profile: hidden until shared, then your numbers and Top 10s without an account', async ({ page, context, request, baseURL, signedIn }) => {
  await seed(request, baseURL, signedIn.token)
  const headers = { Authorization: `Bearer ${signedIn.token}` }
  for (const [url, title, id] of [['animetop10', 'Cowboy Bebop', 1004], ['mangatop10', 'Berserk', 2002]]) {
    await request.get(`${baseURL}/api/${url}/list`, { headers }) // sets out its ten empty places
    const put = await request.put(`${baseURL}/api/${url}/1`, { headers, data: { title, anilistId: id } })
    expect(put.ok(), await put.text()).toBe(true)
  }
  const address = `/u/${encodeURIComponent(signedIn.username)}`
  await page.goto(address)
  await expect(page.getByRole('heading', { name: 'No such hall' })).toBeVisible()
  const open = await request.put(`${baseURL}/api/account/profile`, { headers, data: { isPublic: true } })
  expect(open.ok(), await open.text()).toBe(true)

  // Your own page says it's the one others see
  await page.reload()
  await expect(page.getByRole('heading', { name: signedIn.username, level: 1 })).toBeVisible()
  await expect(page.getByText('This is the page others see.')).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Raise a hall of your own' })).toHaveCount(0)
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  await page.getByRole('button', { name: 'Share this page' }).click()
  await expect(page.getByRole('button', { name: 'Link copied' })).toBeVisible()
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(`${baseURL}${address}`)

  // Signed out
  await page.evaluate(() => localStorage.clear())
  await page.reload()
  await expect(page.locator('.hs-sums')).toHaveText(/^5titles gathered3finished\d+episodes watched\d+chapters read9\.0average score$/)
  await expect(page.locator('main')).not.toContainText(signedIn.email)
  const best = page.getByRole('region', { name: 'Top 10s' })
  await expect(best.getByRole('radio')).toHaveCount(2) // the empty ones aren't hung
  await expect(best.getByRole('link', { name: /Cowboy Bebop/ })).toHaveAttribute('href', '/alfheim?page=Info&id=1004')
  await best.getByRole('radio', { name: /Anime/ }).press('ArrowRight')
  await expect(best.getByRole('link', { name: /Berserk/ })).toHaveAttribute('href', '/valhalla?page=Info&id=2002')
  await page.setViewportSize({ width: 375, height: 812 })
  expect(await noSideways(page)).toBeLessThanOrEqual(0)
  await page.getByRole('link', { name: 'Create an account' }).click()
  await expect(page.getByRole('heading', { name: 'Plant your tree' })).toBeVisible()
})

test('Analytics: the stones, the ranges and the realms', async ({ page, request, baseURL, signedIn }) => {
  await seed(request, baseURL, signedIn.token)
  await page.goto('/analytics')
  const words = page.locator('.an-words')
  await expect(words).toHaveText(/In the last twelve months you spent \d+ hours and finished \d+ titles?\./)
  const stones = page.getByRole('radiogroup', { name: 'Hours by month' })
  await expect(stones.getByRole('radio')).toHaveCount(12)
  await stones.getByRole('radio').last().focus()
  await page.keyboard.press('ArrowLeft')
  await expect(stones.getByRole('radio').nth(10)).toBeChecked()
  await expect(page.getByText('Nothing logged', { exact: true })).toBeVisible()

  await page.getByRole('radio', { name: 'Titles finished' }).click()
  await expect(page.getByRole('radiogroup', { name: 'Titles finished' })).toBeVisible()
  await page.getByRole('radio', { name: 'All time' }).click()
  await expect(words).toHaveText(/^In all you spent/)
  await page.getByRole('radio', { name: 'Valhalla' }).click()
  await expect(page.getByText(/episodes? logged/)).toHaveCount(0)

  const panel = page.getByRole('tabpanel')
  await expect(panel.getByRole('img', { name: '1 title in Valhalla' })).toBeVisible()
  await page.getByRole('tab', { name: 'How you score' }).click()
  await expect(panel.getByRole('region', { name: 'Hall of fame' })).toContainText('Berserk')
  await page.getByRole('radio', { name: 'All realms' }).click()
  await page.getByRole('tab', { name: 'What you follow' }).click()
  await panel.getByRole('button', { name: 'Your score' }).first().click()
  await expect(panel.getByRole('columnheader', { name: 'Your score' }).first()).toHaveAttribute('aria-sort', 'descending')
  await page.getByRole('tab', { name: 'Day by day' }).click()
  await expect(page).toHaveURL(/tab=days/)
  await panel.getByRole('region', { name: 'Your busiest days' }).getByRole('link').first().click()
  await expect(page).toHaveURL(/\/chronicle\?year=\d+&month=\d+/)
  await page.goBack()
  await expect(page.getByRole('tab', { name: 'Day by day' })).toHaveAttribute('aria-selected', 'true')
  await page.setViewportSize({ width: 375, height: 812 })
  expect(await noSideways(page)).toBeLessThanOrEqual(0)
})

test('Account: tabs, your name, sharing and the public page', async ({ page, request, baseURL, signedIn }) => {
  await seed(request, baseURL, signedIn.token)
  await page.goto('/account')
  const glance = page.locator('.ac-glance')
  await expect(glance).toContainText('Private')
  await expect(glance).toContainText('None yet')
  // What was typed is still there after a look at another tab
  const name = `${signedIn.username} II`
  await page.getByRole('textbox', { name: 'Username' }).fill(name)
  await page.getByRole('button', { name: /your last saved copy/ }).click()
  await expect(page).toHaveURL(/tab=backups/)
  await expect(page.getByRole('heading', { name: 'Saved copies' })).toBeVisible()
  await expect(page.getByRole('textbox', { name: 'Username' })).toBeHidden()
  await page.getByRole('tab', { name: 'Profile' }).click()
  await expect(page.getByRole('textbox', { name: 'Username' })).toHaveValue(name)
  await page.getByRole('button', { name: 'Save name' }).click()
  await expect(page.getByText('Saved.', { exact: true })).toBeVisible()
  await page.getByRole('switch', { name: 'Public profile' }).click()
  await expect(glance).toContainText('Public')
  const link = page.getByRole('link', { name: /\/u\// })
  await expect(link).toBeVisible()
  const shared = await link.getAttribute('href')
  await page.setViewportSize({ width: 375, height: 812 })
  expect(await noSideways(page)).toBeLessThanOrEqual(0)
  await page.goto(shared)
  await expect(page.locator('.hs-sums')).toContainText('5titles gathered')
  await expect(page.getByRole('link', { name: /^Enter Jotunheim/ })).toBeVisible()
  expect(await noSideways(page)).toBeLessThanOrEqual(0)
})

test('Year in Review: the best of it, its saga, its months and other years', async ({ page, request, baseURL, signedIn }) => {
  const year = new Date().getFullYear()
  await seed(request, baseURL, signedIn.token)
  await add(request, baseURL, signedIn.token, 'drama', { title: 'My Mister', tmdbId: 70006, type: 'Kdrama', status: 'Completed', rating: 10, genres: ['Drama'], dateStarted: `${year - 1}-02-01`, dateCompleted: `${year - 1}-04-20`, episodes: { current: 16, total: 16 } })
  await page.goto('/review') // added, but nothing with a finish date
  await expect(page.locator('.yr-words')).toContainText('You added 6 titles')
  for (const [title, tmdbId, rating] of [['Severance', 70070, 9], ['Dark', 70071, 7]]) await add(request, baseURL, signedIn.token, 'screen', { title, tmdbId, status: 'Completed', rating, genres: ['Mystery'], dateCompleted: `${year}-01-01`, episodes: { current: 9, total: 9 } })
  await page.reload()
  const title = page.getByRole('heading', { level: 1 })
  await expect(title).toHaveText(`Your ${year}`)
  await expect(page.locator('.yr-words')).toContainText('You finished 2 titles')
  await expect(page.locator('.hs-sums')).toContainText('2titles finished')
  await expect(page.locator('.yr-first')).toContainText('Severance')
  await expect(page.locator('.yr-saga')).toContainText('The first you finished')
  await expect(page.getByRole('row', { name: 'Finished 1 2' })).toBeVisible()
  await expect(page.getByRole('link', { name: `Read ${year} day by day` })).toHaveAttribute('href', '/chronicle')

  await page.getByRole('button', { name: `Show ${year - 1}` }).click()
  await expect(page).toHaveURL(new RegExp(`year=${year - 1}`))
  await expect(title).toHaveText(`Your ${year - 1}`)
  await expect(page.locator('.yr-first')).toContainText('My Mister')
  await expect(page.locator('.yr-saga')).toContainText('79 days from start to finish')
  await page.setViewportSize({ width: 375, height: 812 })
  expect(await noSideways(page)).toBeLessThanOrEqual(0)
  await page.locator('.yr-first').click()
  await expect(page).toHaveURL(/\/midgard\?/)
})

test('an address that leads nowhere shows the way back', async ({ page }) => {
  await page.goto('/no/such/page')
  await expect(page.getByRole('heading', { name: 'No road leads here' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Go back' })).toHaveCount(0) // you came straight here
  await page.setViewportSize({ width: 320, height: 640 })
  expect(await noSideways(page)).toBeLessThanOrEqual(0)
  await page.getByRole('navigation', { name: 'Ways out' }).getByRole('link', { name: /Valhalla/ }).click()
  await expect(page).toHaveURL(/\/valhalla/)
})

test('Backups: save a copy, lose a title, bring it back, and go back completely', async ({ page, request, baseURL, signedIn }) => {
  await seed(request, baseURL, signedIn.token)
  const headers = { Authorization: `Bearer ${signedIn.token}` }
  const list = async realm => (await (await request.get(`${baseURL}/api/media/${realm}`, { headers })).json())
  await page.goto('/account?tab=backups')
  await page.getByRole('button', { name: 'Back up now' }).click()
  await expect(page.getByText('A copy of everything is saved.')).toBeVisible()
  await expect(page.getByRole('list', { name: 'Saved copies' })).toContainText('5 titles')

  const berserk = (await list('manga'))[0]
  await request.delete(`${baseURL}/api/media/manga/${berserk._id}`, { headers })
  await add(request, baseURL, signedIn.token, 'anime', { title: 'Later one', anilistId: 9009, status: 'Plan to Watch' })
  await page.getByRole('button', { name: /^Bring back the copy/ }).click()
  await page.setViewportSize({ width: 375, height: 812 })
  expect(await noSideways(page)).toBeLessThanOrEqual(0)
  await page.getByRole('button', { name: 'Bring it back' }).click()
  await expect(page.getByText('Done. 1 title brought back, 4 already there.')).toBeVisible()
  expect((await list('manga')).map(e => [e.title, e.rating])).toEqual([['Berserk', 10]])
  expect(await list('anime')).toHaveLength(3)

  // The same from a file, all the way back
  const file = await (await request.get(`${baseURL}/api/account/export`, { headers })).json()
  file.anime = file.anime.filter(e => e.title !== 'Later one')
  await page.getByRole('tab', { name: 'Import' }).click()
  await page.locator('input[type=file]').setInputFiles({ name: 'yggdrasil-backup.txt', mimeType: 'text/plain', buffer: Buffer.from(JSON.stringify(file)) })
  await page.getByRole('radio', { name: /Go back to it completely/ }).click()
  await page.getByRole('button', { name: 'Bring it back' }).click()
  await expect(page.getByText('Done. Everything is as it was, with 5 titles.')).toBeVisible()
  expect((await list('anime')).map(e => e.title)).toEqual(['Cowboy Bebop', 'Mob Psycho 100'])
  await page.getByRole('tab', { name: 'Backups' }).click()
  await expect(page.getByRole('list', { name: 'Saved copies' })).toContainText('Saved before going back')
})

test('My List before signing in: the same in every realm, and back to it afterwards', async ({ page, account }) => {
  for (const realm of ['valhalla', 'midgard', 'jotunheim', 'alfheim']) {
    await page.goto(`/${realm}`)
    await page.getByRole('navigation').getByRole('link', { name: 'My List', exact: true }).click()
    await expect(page.getByRole('heading', { name: 'My List', level: 1 })).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Your list is kept here' })).toBeVisible()
    await expect(page.getByRole('main').getByRole('link', { name: 'Create an account' })).toBeVisible()
  }
  await page.getByRole('main').getByRole('link', { name: 'Sign in' }).click()
  await page.getByRole('textbox', { name: 'Email' }).fill(account.email)
  await page.getByRole('textbox', { name: 'Password', exact: true }).fill(account.password)
  await page.getByRole('button', { name: 'Sign in', exact: true }).click()
  await expect(page).toHaveURL(/\/alfheim\?page=My(\+|%20)List/)
  await expect(page.getByRole('heading', { name: 'Your list is kept here' })).toHaveCount(0)
})

test('your own pages ask for an account first', async ({ page }) => {
  for (const path of ['/chronicle', '/oracle', '/analytics', '/legends', '/account', '/review']) {
    await page.goto(path)
    await expect(page).toHaveURL(/\/profile$/)
  }
})
