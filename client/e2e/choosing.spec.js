// Finding something to watch: Compare and the advanced search, which are the
// same pages in every realm.
import { test, expect } from './fixtures/test.js'
import { REALMS } from './fixtures/realms.js'

const MOODS = ['My taste', 'Something short', 'A finished story', 'Loved by most', 'Something different']

for (const realm of REALMS) {
  test(`${realm.name}: Compare picks one of two titles, says why, and starts it`, async ({ page, signedIn: _ }) => {
    await page.goto(`${realm.path}?page=Compare`)
    const main = page.getByRole('main')
    for (const [label, q, title] of [['Add a title', realm.query, realm.title], ['Add another title', realm.top10Query, realm.top10Title]]) {
      await main.getByLabel(label, { exact: true }).fill(q)
      await main.locator('.cp-found').getByRole('button', { name: title }).first().click()
      await expect(main.getByRole('button', { name: `Remove ${title} from the comparison` })).toBeVisible()
    }
    const best = main.locator('.cp-best'), other = main.locator('.cp-other')
    await expect(best).toHaveCount(1)
    await expect(other).toHaveCount(1)
    await expect(other).toContainText('Pick it instead if')
    await expect(main.getByRole('heading', { name: 'Where they differ' })).toBeVisible()
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0)

    const moods = main.getByRole('radiogroup', { name: 'What matters most right now?' }).getByRole('radio')
    await expect(moods).toHaveText(MOODS)
    await moods.first().focus()
    await page.keyboard.press('ArrowRight')
    await expect(moods.nth(1)).toHaveAttribute('aria-checked', 'true')
    await expect(moods.nth(1)).toBeFocused()

    const doing = realm.active === 'Reading' ? 'reading' : 'watching'
    await best.getByRole('button', { name: `Start ${doing}` }).click()
    await expect(best).toContainText(`In your list: ${realm.active}`)

    await main.getByRole('button', { name: `Remove ${realm.title} from the comparison` }).click()
    await expect(best).toHaveCount(0)
    await expect(page).toHaveURL(url => !decodeURIComponent(url.search).includes(`${realm.infoId}`))
  })

  test(`${realm.name}: the advanced search narrows a search and works without words`, async ({ page }) => {
    await page.goto(`${realm.path}?page=Search&q=${realm.query}`)
    const main = page.getByRole('main')
    await expect(main.getByRole('link', { name: realm.title }).first()).toBeVisible()
    await main.getByRole('button', { name: /Advanced/ }).click()
    expect(await main.locator('.se-panel .yf-pop-label').allTextContents()).toEqual(['Type', 'Genres', 'Status', 'Score', 'From year', 'To year', realm.active === 'Reading' ? 'Chapters' : 'Episodes', 'My list'])

    // Without words the choices alone find titles
    await page.goto(`${realm.path}?page=Search&genre=Drama`)
    await expect(main.locator('.se-tile').first()).toBeVisible()
    await main.getByRole('button', { name: 'Clear all' }).first().click()
    await expect(page).not.toHaveURL(/genre=/)

    // By length, which leaves films out
    await page.goto(`${realm.path}?page=Search&length=1-${realm.active === 'Reading' ? 25 : 12}`)
    await expect(main.locator('.se-grid .se-tile, .se-none').first()).toBeVisible()
    await expect(main.locator('.se-none[role="alert"]')).toHaveCount(0)
  })

  test(`${realm.name}: a title found by Search is planned with + and taken back with Undo`, async ({ page, signedIn: _ }) => {
    await page.goto(`${realm.path}?page=Search&q=${realm.query}`)
    const main = page.getByRole('main'), found = main.locator('.se-tile').filter({ has: page.locator('b').getByText(realm.title, { exact: true }) }).first()
    const plus = found.getByRole('button', { name: `Add ${realm.title} to` })
    await found.scrollIntoViewIfNeeded()
    await found.hover()
    await plus.click()
    await expect(found.locator('.is-listed')).toHaveText('Planned')
    await expect(plus).toHaveCount(0)
    await page.getByRole('button', { name: 'Undo' }).click()
    await expect(found.locator('.is-listed')).toHaveCount(0)
    await expect(plus).toHaveCount(1)
  })
}
