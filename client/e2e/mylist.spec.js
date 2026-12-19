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

test('My List: clicking two column headers builds a "Sorted by" chain', async ({ page, request, baseURL, signedIn }) => {
  await seedAnime(request, baseURL, signedIn.token, [
    { title: 'Mob Psycho 100', anilistId: 1005, year: 2016, rating: 9, episodes: { current: 4, total: 12 } },
    { title: 'Cowboy Bebop', anilistId: 1004, year: 1998, rating: 7, episodes: { current: 26, total: 26 } },
  ])
  await page.goto('/alfheim?page=My+List')
  const rows = page.getByRole('main').getByRole('row')
  await expect(rows.filter({ hasText: 'Cowboy Bebop' })).toBeVisible()
  await expect(rows.filter({ hasText: 'Mob Psycho 100' })).toBeVisible()

  // Two clicks in the same instant must build a two-level chain, even though
  // the URL behind it updates in a router transition (regression guard)
  await page.evaluate(() => {
    const btn = name => [...document.querySelectorAll('button')].find(b => b.getAttribute('aria-label') === name || b.textContent.trim() === name)
    btn('Sort by Title').click()
    btn('Sort by Year').click()
  })

  await expect(page.getByText('Sorted by', { exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: /^Level 1: Title, / })).toBeVisible()
  await expect(page.getByRole('button', { name: /^Level 2: Year, / })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Reset' })).toBeVisible()

  // Title is the first key: A before M
  const titles = await page.getByRole('main').getByRole('row').getByRole('link').allTextContents()
  expect(titles.findIndex(t => t.includes('Cowboy Bebop'))).toBeLessThan(titles.findIndex(t => t.includes('Mob Psycho 100')))

  // Reset goes back to the default order (newest first)
  await page.getByRole('button', { name: 'Reset' }).click()
  await expect(page.getByRole('button', { name: /^Level 2: / })).toHaveCount(0)
})
