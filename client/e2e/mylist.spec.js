import { test, expect } from './fixtures/test.js'

// Two entries straight through the API, so the test is about sorting only.
async function seedAnime(request, baseURL, token, entries) {
  for (const e of entries) {
    const res = await request.post(`${baseURL}/api/media/anime`, {
      headers: { Authorization: `Bearer ${token}` },
      data: { format: 'Series', status: 'Watching', ...e },
    })
    expect(res.status(), await res.text()).toBe(201)
  }
}

// The sort lives in the column headers: the active ones say their direction
// (and their level, with more than one) in their accessible name.
const header = (page, name) => page.getByRole('main').getByRole('columnheader').getByRole('button', { name })
const titleOrder = async page => (await page.getByRole('main').getByRole('row').getByRole('link').allTextContents())
  .map(t => (t.includes('Cowboy Bebop') ? 'Cowboy Bebop' : t.includes('Mob Psycho 100') ? 'Mob Psycho 100' : null))
  .filter(Boolean)

test('My List: header clicks build a sort chain the headers show', async ({ page, request, baseURL, signedIn }) => {
  // Mob Psycho is added last, so the default order (newest added) puts it first
  await seedAnime(request, baseURL, signedIn.token, [
    { title: 'Cowboy Bebop', anilistId: 1004, year: 1998, rating: 7, episodes: { current: 26, total: 26 } },
    { title: 'Mob Psycho 100', anilistId: 1005, year: 2016, rating: 9, episodes: { current: 4, total: 12 } },
  ])
  await page.goto('/alfheim?page=My+List')
  const rows = page.getByRole('main').getByRole('row')
  await expect(rows.filter({ hasText: 'Cowboy Bebop' })).toBeVisible()
  await expect(rows.filter({ hasText: 'Mob Psycho 100' })).toBeVisible()

  // Opens on All, newest added first, with no "Sorted by" strip
  await expect(page.getByRole('group', { name: 'Filter by status' }).getByRole('button', { name: /^All\b/ })).toHaveAttribute('aria-pressed', 'true')
  await expect(header(page, /^Added: newest first/)).toBeVisible()
  await expect(page.getByText('Sorted by', { exact: true })).toHaveCount(0)
  expect(await titleOrder(page)).toEqual(['Mob Psycho 100', 'Cowboy Bebop'])

  // Two clicks in the same instant must build a two-level chain, even though
  // the URL behind it updates in a router transition (regression guard)
  await page.evaluate(() => {
    const btn = label => [...document.querySelectorAll('th button')].find(b => b.textContent.trim().startsWith(label))
    btn('Title').click()
    btn('Year').click()
  })
  await expect(header(page, /^Title: sort level 1, A → Z/)).toBeVisible()
  await expect(header(page, /^Year: sort level 2, newest first/)).toBeVisible()
  await expect(header(page, /^Sort by Added/)).toBeVisible()
  expect(await titleOrder(page)).toEqual(['Cowboy Bebop', 'Mob Psycho 100'])

  // Reset (in the Sort sheet) goes back to the default order
  await page.getByRole('button', { name: 'Sort (changed)' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Reset' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Close' }).click()
  await expect(header(page, /^Added: newest first/)).toBeVisible()
  await expect(header(page, /sort level/)).toHaveCount(0)
  expect(await titleOrder(page)).toEqual(['Mob Psycho 100', 'Cowboy Bebop'])
})

test('My List: clicking one column again and again keeps reversing it', async ({ page, request, baseURL, signedIn }) => {
  await seedAnime(request, baseURL, signedIn.token, [
    { title: 'Cowboy Bebop', anilistId: 1004, year: 1998 },
    { title: 'Mob Psycho 100', anilistId: 1005, year: 2016 },
  ])
  await page.goto('/alfheim?page=My+List')
  await expect(page.getByRole('main').getByRole('row').filter({ hasText: 'Cowboy Bebop' })).toBeVisible()

  // One click at a time, waiting for each
  const steps = [['A → Z', ['Cowboy Bebop', 'Mob Psycho 100']], ['Z → A', ['Mob Psycho 100', 'Cowboy Bebop']]]
  for (let i = 0; i < 5; i++) {
    await header(page, /^(Sort by Title|Title: )/).click()
    const [dir, order] = steps[i % 2]
    await expect(header(page, new RegExp(`^Title: ${dir}\\.`))).toBeVisible()
    expect(await titleOrder(page)).toEqual(order)
  }

  // Three quick clicks (faster than the URL settles) still flip three times:
  // A → Z (after the five above) becomes Z → A
  await page.evaluate(async () => {
    const btn = () => [...document.querySelectorAll('th button')].find(b => b.textContent.trim().startsWith('Title'))
    for (let i = 0; i < 3; i++) {
      btn().click()
      await new Promise(r => setTimeout(r, 30))
    }
  })
  await expect(header(page, /^Title: Z → A\./)).toBeVisible()
  expect(await titleOrder(page)).toEqual(['Mob Psycho 100', 'Cowboy Bebop'])
})
