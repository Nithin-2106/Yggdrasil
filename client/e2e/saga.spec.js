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
  await expect(wheel).toHaveAttribute('aria-valuetext', /Nothing logged/)
  await page.keyboard.press('End')
  await page.getByRole('button', { name: 'Open this day' }).click()
  await expect(page.locator('.ch-date').first()).toBeFocused()

  const story = page.getByRole('region', { name: 'Your story, newest first' })
  await expect(story.getByRole('link', { name: 'Berserk' })).toBeVisible()
  await page.getByRole('radio', { name: 'Alfheim' }).click()
  await expect(story.getByRole('link', { name: 'Berserk' })).toHaveCount(0)

  const line = 'Remove “Watched episodes 1–4” for Mob Psycho 100'
  await story.getByRole('button', { name: line }).click()
  await story.getByRole('button', { name: 'Press again to remove this line' }).click()
  await expect(story.getByText('Watched episodes 1–4')).toHaveCount(0)
  await expect(wheel).toHaveAttribute('aria-valuetext', /26 episodes/)

  await page.setViewportSize({ width: 375, height: 812 })
  expect(await noSideways(page)).toBeLessThanOrEqual(0)
})

test('Oracle: picks can be planned, hidden and brought back; realms switch', async ({ page, request, baseURL, signedIn }) => {
  await seed(request, baseURL, signedIn.token)
  await page.goto('/for-you') // one of the two pages it replaced
  await expect(page).toHaveURL(/\/oracle$/)
  await expect(page.getByRole('heading', { level: 1 })).toContainText('You ')
  await expect(page.getByRole('link', { name: /^Mystery: you average/ })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'You and the crowd' })).toBeVisible()

  const large = page.locator('.or-fate')
  await expect(large).toHaveCount(3)
  const title = await large.first().getByRole('heading').innerText()
  await large.first().getByRole('button', { name: /^Don’t suggest/ }).click()
  await expect(large.first().getByRole('heading')).not.toHaveText(title)
  await page.getByRole('button', { name: 'Undo' }).click()
  await expect(large.first().getByRole('heading')).toHaveText(title)
  await large.first().getByRole('button', { name: /^Add / }).click()
  await expect(large.first().getByText('In Plan to Watch')).toBeVisible()

  await page.getByRole('radio', { name: 'Valhalla' }).click()
  await expect(large.first()).toContainText('Manga')
  await expect(page.getByRole('heading', { name: 'Actors' })).toHaveCount(0)

  await page.getByRole('radio', { name: 'Jotunheim' }).click()
  await expect(large.first()).toContainText('Series & movies')

  await page.setViewportSize({ width: 375, height: 812 })
  expect(await noSideways(page)).toBeLessThanOrEqual(0)
})

test('Profile: the four realms, what is under way, and signing out twice-tapped', async ({ page, request, baseURL, signedIn }) => {
  await seed(request, baseURL, signedIn.token)
  await page.goto('/profile')
  await expect(page.getByText('5 titles gathered across the four realms.')).toBeVisible()
  await expect(page.getByRole('link', { name: 'Enter Alfheim, anime, 2 titles' })).toHaveAttribute('href', '/alfheim')
  const now = page.getByRole('region', { name: 'In the middle of' })
  await expect(now.getByRole('listitem')).toHaveCount(2)
  await expect(now).toContainText('Episode 4 of 12')
  const out = page.getByRole('button', { name: 'Sign out', exact: true })
  await out.click()
  await expect(page.getByRole('button', { name: 'Tap again to sign out' })).toBeVisible()
  await expect(out).toBeVisible({ timeout: 6000 }) // lets go by itself
  await page.setViewportSize({ width: 375, height: 812 })
  expect(await noSideways(page)).toBeLessThanOrEqual(0)
})

test('Analytics: the stones, the ranges and the realms', async ({ page, request, baseURL, signedIn }) => {
  await seed(request, baseURL, signedIn.token)
  await page.goto('/analytics')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(/In the last twelve months you spent \d+ hours and finished \d+ titles?\./)
  const stones = page.getByRole('radiogroup', { name: 'Hours by month' })
  await expect(stones.getByRole('radio')).toHaveCount(12)
  await stones.getByRole('radio').last().focus()
  await page.keyboard.press('ArrowLeft')
  await expect(stones.getByRole('radio').nth(10)).toBeChecked()
  await expect(page.getByText('Nothing logged.')).toBeVisible()

  await page.getByRole('radio', { name: 'Titles finished' }).click()
  await expect(page.getByRole('radiogroup', { name: 'Titles finished' })).toBeVisible()
  await page.getByRole('radio', { name: 'All time' }).click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(/^In all you spent/)
  await page.getByRole('radio', { name: 'Valhalla' }).click()
  await expect(page.getByText('episode logged')).toHaveCount(0)
  await expect(page.getByRole('region', { name: 'Hall of fame' })).toContainText('Berserk')
  await page.setViewportSize({ width: 375, height: 812 })
  expect(await noSideways(page)).toBeLessThanOrEqual(0)
})

test('Account and Year in Review: sections, sharing and the public page', async ({ page, request, baseURL, signedIn }) => {
  await seed(request, baseURL, signedIn.token)
  await page.goto('/account')
  await page.getByRole('link', { name: 'Backup & import' }).click()
  await expect(page.getByRole('heading', { name: 'Backup & import' })).toBeFocused()
  await page.getByRole('switch').click()
  const link = page.getByRole('link', { name: /\/u\// })
  await expect(link).toBeVisible()
  const shared = await link.getAttribute('href')
  await page.setViewportSize({ width: 375, height: 812 })
  expect(await noSideways(page)).toBeLessThanOrEqual(0)
  await page.goto('/review')
  await expect(page.getByRole('heading', { name: `Your ${new Date().getFullYear()}` })).toBeVisible()
  expect(await noSideways(page)).toBeLessThanOrEqual(0)
  await page.goto(shared)
  await expect(page.getByText(/5 titles gathered/)).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Jotunheim' })).toBeVisible()
  expect(await noSideways(page)).toBeLessThanOrEqual(0)
})

test('your own pages ask for an account first', async ({ page }) => {
  for (const path of ['/chronicle', '/oracle', '/analytics', '/account', '/review']) {
    await page.goto(path)
    await expect(page).toHaveURL(/\/profile$/)
  }
})
