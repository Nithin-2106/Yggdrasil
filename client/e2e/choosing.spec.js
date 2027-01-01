// Finding something to watch: Compare and the advanced search, which are the
// same pages in every realm.
import { test, expect } from './fixtures/test.js'
import { REALMS } from './fixtures/realms.js'

const MOODS = ['My taste', 'Something short', 'A finished story', 'Loved by most', 'Something different']

for (const realm of REALMS) {
  test(`${realm.name}: Compare picks one of two titles, and says why`, async ({ page }) => {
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

    // On a phone the two stand side by side
    await page.setViewportSize({ width: 390, height: 800 })
    await expect.poll(async () => { // (the page is still settling at first)
      const [a, b] = await Promise.all([realm.title, realm.top10Title].map(t => main.getByRole('button', { name: `Remove ${t} from the comparison` }).boundingBox()))
      return Math.abs(a.y - b.y)
    }).toBeLessThan(40)
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0)

    await main.getByRole('button', { name: `Remove ${realm.title} from the comparison` }).click()
    await expect(best).toHaveCount(0)
    await expect(page).toHaveURL(url => !decodeURIComponent(url.search).includes(`${realm.infoId}`))
  })

  test(`${realm.name}: the advanced search narrows a search and works without words`, async ({ page }) => {
    await page.goto(`${realm.path}?page=Search&q=${realm.query}`)
    const main = page.getByRole('main')
    await expect(main.getByRole('link', { name: realm.title }).first()).toBeVisible()
    await main.getByRole('button', { name: /Advanced/ }).click()
    expect(await main.locator('.se-panel .yf-pop-label').allTextContents()).toEqual(['Type', 'Genres', 'Status', 'Score', 'Year', realm.active === 'Reading' ? 'Chapters' : 'Episodes', 'My list', '18+ titles'])

    const choose = async (field, option) => {
      await main.locator('.se-panel .yf-pop').filter({ hasText: field }).getByRole('button').click()
      await main.getByRole('option', { name: option, exact: true }).click()
    }
    await choose('Year', '2010s')
    await expect(page).toHaveURL(/from=2010&to=2019/)

    // 18+ titles are in unless left out, which this device remembers
    const adult = main.locator('.se-panel .yf-pop').filter({ hasText: '18+ titles' }).locator('.yf-pop-val')
    await expect(adult).toHaveText('Including 18+')
    await choose('18+ titles', 'Only 18+')
    await expect(page).toHaveURL(/adult=only/)
    await choose('18+ titles', 'No 18+')
    await expect(page).not.toHaveURL(/adult=/)
    await page.reload()
    await expect(adult).toHaveText('No 18+')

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

  test(`${realm.name}: the bar's search shows titles of this realm, all results and pages only`, async ({ page, signedIn: _ }) => {
    await page.goto(realm.path)
    const box = page.locator('.rn-search-input')
    await box.fill(realm.query)
    const drop = page.getByRole('listbox')
    await expect(drop.locator('.rn-sopt.is-title').first()).toBeVisible()
    expect(await drop.locator('.rn-sopt.is-title').count()).toBeLessThanOrEqual(3)
    await expect(drop.locator('.rn-sopt.is-title').filter({ hasText: realm.title }).first()).toBeVisible()
    await expect(drop.getByRole('option', { name: /^All results for/ })).toBeVisible()
    await expect(page.locator('.rn-sdrop')).not.toContainText(/your list|other realms/i)
    // What an older version remembered goes, and this search isn't kept
    await page.evaluate(() => localStorage.setItem('ygg:recent-search:x', '["old words"]'))
    await box.press('Enter')
    await expect(page).toHaveURL(/page=Search/)
    await expect(page.getByRole('main').locator('.se-grid')).toContainText(realm.title)
    await page.goto(`${realm.path}?page=Search`)
    await expect(page.getByRole('heading', { name: 'Search', exact: true })).toBeVisible()
    await expect(page.getByText(/last searches/i)).toHaveCount(0)
    await box.click()
    await expect(page.locator('.rn-sdrop')).toBeVisible()
    await expect(page.locator('.rn-sdrop')).not.toContainText(new RegExp(`recent|${realm.query}`, 'i'))
    // (the Dashboard's saved lists may hold a title of that name)
    expect(await page.evaluate(q => Object.entries(localStorage).filter(([k, v]) => k.includes('search') || !k.startsWith('ygg:cache:') && v.toLowerCase().includes(`"${q.toLowerCase()}"`)).map(([k]) => k), realm.query)).toEqual([])
  })
}
