// The same journeys in each realm: dashboard, Browse, Search → Info → My List.
import { test, expect, expectImagesLoaded } from './fixtures/test.js'
import { REALMS } from './fixtures/realms.js'

const escape = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
const POSTERS = 'img[src*="s4.anilist.co"], img[src*="image.tmdb.org"]'

for (const realm of REALMS) {
  test.describe(realm.name, () => {
    test('dashboard shows the spotlight and Explore cards with their posters', async ({ page }) => {
      await page.goto(realm.path)
      const spotlight = page.getByRole('region', { name: realm.spotlight })
      await expect(spotlight.getByRole('heading', { level: 2 }).first()).toBeVisible()
      await expectImagesLoaded(spotlight.locator(POSTERS))

      const explore = page.locator('section').filter({ has: page.getByRole('heading', { name: 'Explore', exact: true }) })
      await explore.scrollIntoViewIfNeeded()
      await expect.poll(() => explore.getByRole('link').count(), { message: 'Explore cards' }).toBeGreaterThanOrEqual(6)
      await expectImagesLoaded(explore.locator(POSTERS), { min: 4 })
    })

    test('Browse shows cards and "Show more" adds more', async ({ page }) => {
      await page.goto(`${realm.path}?page=Browse`)
      await expect(page.getByRole('heading', { name: 'BROWSE', level: 1 })).toBeVisible()
      const cards = page.locator('main a[href*="page=Info"]')
      await expect.poll(() => cards.count(), { message: 'first page of cards' }).toBeGreaterThanOrEqual(10)
      await expectImagesLoaded(page.locator('main').locator(POSTERS), { min: 4 })
      const before = await cards.count()
      const more = page.getByRole('button', { name: /^Show more/ })
      await more.scrollIntoViewIfNeeded()
      await more.click()
      await expect.poll(() => cards.count(), { message: 'cards after Show more' }).toBeGreaterThan(before)
    })

    test('search → Info → add to My List, edit, delete and undo', async ({ page, signedIn: _ }) => {
      await page.goto(realm.path)
      const nav = page.getByRole('navigation', { name: `${realm.name} navigation` })
      const search = nav.getByRole(realm.searchBox[0], { name: realm.searchBox[1] })
      await search.fill(realm.query)
      await search.press('Enter')
      await expect(page).toHaveURL(new RegExp(`page=Search.*q=${realm.query}`, 'i'))

      const main = page.getByRole('main')
      await main.getByRole('link', { name: realm.title, exact: true }).first().click()
      await expect(page).toHaveURL(new RegExp(`page=Info.*id=${realm.infoId}`))
      await expect(main.getByRole('heading', { level: 2, name: new RegExp(`^${escape(realm.title)}`) })).toBeVisible()

      // Add it with a status, progress and score
      await main.getByRole('button', { name: '+ Add to My List' }).click()
      let dialog = page.getByRole('dialog')
      await dialog.getByRole('radio', { name: realm.active, exact: true }).check()
      await dialog.getByRole('spinbutton', { name: realm.progress }).fill('3')
      await dialog.getByRole('button', { name: 'Rate 8', exact: true }).click()
      await dialog.getByRole('button', { name: '✓ Submit' }).click()
      await expect(dialog).toBeHidden()
      await expect(main.getByRole('button', { name: new RegExp(`^${realm.active} · Edit`) })).toBeVisible()

      // It's in My List
      await nav.getByRole('link', { name: 'My List', exact: true }).click()
      await expect(page.getByRole('heading', { name: 'MY LIST', level: 1 })).toBeVisible()
      const row = main.getByRole('row').filter({ has: page.getByRole('link', { name: realm.title, exact: true }) })
      await expect(row).toBeVisible()
      await expect(row).toContainText(/3\s*\/\s*\d+/)
      await expect(row.getByRole('img', { name: /^8 out of 10/ })).toBeVisible()

      // Edit it
      await row.getByRole('button', { name: `Edit ${realm.title}` }).click()
      dialog = page.getByRole('dialog')
      await dialog.getByRole('spinbutton', { name: realm.progress }).fill('5')
      await dialog.getByRole('button', { name: 'Rate 9', exact: true }).click()
      await dialog.getByRole('button', { name: '✓ Update' }).click()
      await expect(dialog).toBeHidden()
      await expect(row).toContainText(/5\s*\/\s*\d+/)
      await expect(row.getByRole('img', { name: /^9 out of 10/ })).toBeVisible()

      // Delete it (two taps), then Undo brings it back
      await row.getByRole('button', { name: `Edit ${realm.title}` }).click()
      dialog = page.getByRole('dialog')
      await dialog.getByRole('button', { name: '✕ Delete' }).click()
      await dialog.getByRole('button', { name: 'Tap again to delete' }).click()
      await expect(dialog).toBeHidden()
      await expect(row).toHaveCount(0)
      await page.getByRole('button', { name: 'Undo' }).click()
      await expect(row).toBeVisible()
      await expect(row).toContainText(/5\s*\/\s*\d+/)
    })
  })
}
