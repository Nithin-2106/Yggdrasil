// The Info page's other ratings: IMDb, Rotten Tomatoes, and a MyDramaList one typed in by hand.
import { test, expect } from './fixtures/test.js'
import { REALMS } from './fixtures/realms.js'

const info = key => { const r = Object.values(REALMS).find(x => x.key === key); return `${r.path}?page=Info&id=${r.infoId}` }
const answer = (page, body) => page.route('**/api/account/ratings?*', route => route.fulfill({ json: body }))
const main = page => page.getByRole('main')
const opener = page => main(page).getByTitle('Other ratings')

test('Midgard: IMDb opens under TMDB, and an MDL rating is added, changed and removed', async ({ page, signedIn: _ }) => {
  await answer(page, { state: 'ok', imdb: { score: 8.6, votes: 52345 }, rt: null })
  await page.goto(info('midgard'))
  await expect(page.locator('.ip-more')).toHaveCount(0)
  await opener(page).click()
  const more = page.locator('.ip-more')
  await expect(more.getByRole('group', { name: 'IMDb' })).toContainText('8.6 / 1052K votes')
  await expect(more.getByRole('link', { name: /MyDramaList/ })).toHaveAttribute('href', 'https://mydramalist.com/search?q=Signal')

  await more.getByRole('button', { name: /Add rating/ }).click()
  const score = more.getByLabel('MDL rating', { exact: true }), votes = more.getByLabel(/^Votes/)
  await expect(score).toBeFocused()
  await score.fill('86'); await score.press('Enter')
  await expect(more.getByRole('alert')).toContainText('from 1 to 10')
  await score.fill('8,9'); await votes.fill('45,210')
  await more.getByRole('button', { name: 'Save' }).click()
  const mine = more.getByRole('button', { name: 'MyDramaList rating: 8.9 out of 10, 45K votes, added by you. Change it' })
  await expect(mine).toBeVisible()
  await expect(more.locator('form')).toHaveCount(0)
  // (it was opened by a click: no keyboard ring is drawn around it)
  await expect(mine).toBeFocused()
  await expect(mine).toHaveCSS('outline-style', 'none')

  // It is in the account
  await page.reload()
  await opener(page).click()
  await mine.click()
  await expect(votes).toHaveValue('45,210')
  await more.getByRole('button', { name: 'Remove' }).click()
  await expect(more.getByRole('button', { name: /Add rating/ })).toBeVisible()
  await opener(page).click()
  await expect(more).toHaveCount(0)
})

test('Jotunheim: Rotten Tomatoes stands beside IMDb, and a failed lookup can be tried again', async ({ page, signedIn: _ }) => {
  await answer(page, { state: 'down', imdb: null, rt: null })
  await page.goto(info('jotunheim'))
  await opener(page).click()
  const more = page.locator('.ip-more')
  await expect(more.getByRole('button', { name: /Try again/ })).toHaveCount(2)
  await answer(page, { state: 'ok', imdb: null, rt: 96 })
  await more.getByRole('button', { name: /Try again/ }).first().click()
  await expect(more.getByRole('group', { name: 'IMDb' })).toContainText('No rating')
  await expect(more.getByRole('group', { name: 'Rotten Tomatoes' })).toContainText('96%')
  await expect(more.getByText('MDL')).toHaveCount(0)
})

test('Alfheim: IMDb opens under AniList, for the whole series', async ({ page, signedIn: _ }) => {
  await answer(page, { state: 'ok', imdb: { score: 8.9, votes: 412345 }, rt: 97 })
  const asked = page.waitForRequest(/account\/ratings\?/)
  await page.goto(info('alfheim'))
  await opener(page).click()
  expect((await asked).url()).toMatch(/kind=anime&id=1001/)
  const more = page.locator('.ip-more')
  await expect(more.getByRole('group', { name: 'IMDb' })).toContainText('8.9 / 10412K votes · the whole series')
  await expect(more.locator('> *')).toHaveCount(1)
  for (const [width, height] of [[1366, 768], [412, 915], [320, 640]]) {
    await page.setViewportSize({ width, height })
    await page.reload()
    await opener(page).click()
    await expect(more).toContainText('the whole series')
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0)
  }
})

for (const [key, api, ids] of [
  ['midgard', 'drama', [70001, 70002, 70003]],
  ['alfheim', 'anime', [1002, 1003, 1004]],
]) test(`${key}: what a rating means for you shows until the title has your score`, async ({ page, request, baseURL, signedIn }) => {
  const send = (method, path, data) => request[method](`${baseURL}/api/media/${api}${path}`, { headers: { Authorization: `Bearer ${signedIn.token}` }, data })
  const own = key === 'midgard' ? id => ({ tmdbId: id, type: 'Kdrama' }) : id => ({ anilistId: id })
  for (const id of ids) expect((await send('post', '', { title: `Title ${id}`, format: 'Series', status: 'Completed', rating: 5, ...own(id) })).status()).toBe(201)
  await page.goto(info(key))
  const line = main(page).locator('.ip-scores .ip-you')
  await expect(line).toHaveText(/^about \d\.\d for you$/)

  const dialog = page.getByRole('dialog')
  await main(page).getByRole('button', { name: 'Give it a score' }).click()
  await dialog.getByRole('slider', { name: 'My score' }).fill('8')
  await dialog.getByRole('button', { name: /^(Save|Add|Create)/ }).last().click()
  await expect(main(page).getByRole('button', { name: /^My score: 8 out of 10/ })).toBeVisible()
  await expect(line).toHaveCount(0)

  // Taking the score away brings it back
  await main(page).getByRole('button', { name: /^My score: 8 out of 10/ }).click()
  await dialog.getByRole('button', { name: 'Clear my score' }).click()
  await dialog.getByRole('button', { name: 'Save changes' }).click()
  await expect(line).toHaveText(/^about \d\.\d for you$/)
})
