// The same journeys in each realm: dashboard, Archive, Search → Info → My List.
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

    test('Archive has the shared tabs and filters, and "Show more" adds cards', async ({ page }) => {
      await page.goto(`${realm.path}?page=Archive`)
      await expect(page.getByRole('heading', { name: 'ARCHIVE', level: 1 })).toBeVisible()
      // Every realm: the same tabs and filters, in the same order
      const tabs = page.getByRole('group', { name: 'Show', exact: true }).getByRole('button')
      expect(await tabs.evaluateAll(els => els.map(el => el.getAttribute('aria-label')))).toEqual(
        ['Currently Airing', 'Trending', 'Most Popular', 'Top Rated', 'Recently Released', 'Upcoming'])
      const filters = page.getByRole('group', { name: 'Filters' })
      expect(await filters.locator('.yf-pop-label').allTextContents()).toEqual(['Type', 'Genre', 'Year'])

      await tabs.filter({ hasText: 'Popular' }).click()
      await expect(page).toHaveURL(/tab=popular/)
      await expect(page.getByRole('heading', { name: 'Most Popular', level: 2 })).toBeVisible()
      const cards = page.locator('main .ar-card')
      await expect.poll(() => cards.count(), { message: 'first page of cards' }).toBeGreaterThanOrEqual(10)
      await expectImagesLoaded(page.locator('main').locator(POSTERS), { min: 4 })
      const before = await cards.count()
      const more = page.getByRole('button', { name: /^Show more/ })
      await more.scrollIntoViewIfNeeded()
      await more.click()
      await expect.poll(() => cards.count(), { message: 'cards after Show more' }).toBeGreaterThan(before)

      // Info and Back: the same cards, at the same spot
      const loaded = await cards.count()
      await cards.nth(loaded - 1).scrollIntoViewIfNeeded()
      const y = await page.evaluate(() => window.scrollY)
      await cards.nth(loaded - 1).click()
      await expect(page).toHaveURL(/page=Info/)
      await page.goBack()
      await expect(cards).toHaveCount(loaded)
      await expect.poll(async () => Math.abs(await page.evaluate(() => window.scrollY) - y), { message: 'scroll restored' }).toBeLessThan(120)
    })

    test('an old Browse or Rankings link opens the Archive', async ({ page }) => {
      for (const old of ['Browse', 'Rankings']) {
        await page.goto(`${realm.path}?page=${old}`)
        await expect(page.getByRole('heading', { name: 'ARCHIVE', level: 1 })).toBeVisible()
      }
    })

    test('Info: every tab opens, and your place moves by button and by episode', async ({ page, request, baseURL, signedIn }) => {
      const unit = realm.active === 'Reading' ? 'Chapter' : 'Episode'
      await page.goto(`${realm.path}?page=Info&id=${realm.infoId}`)
      const main = page.getByRole('main')
      const tabs = main.getByRole('tab')
      await expect(tabs.first()).toHaveAttribute('aria-selected', 'true')
      const names = await tabs.evaluateAll(els => els.map(el => el.id))
      for (const id of names.slice(1)) {
        await main.locator(`#${id}`).click()
        await expect(main.locator(`#${id}`)).toHaveAttribute('aria-selected', 'true')
        await expect(main.getByRole('tabpanel').locator('.ip-card').first()).toBeVisible()
      }
      // The open tab is in the link, so it is there again after a reload
      await expect(page).toHaveURL(/tab=/)
      await page.reload()
      await expect(main.locator(`#${names.at(-1)}`)).toHaveAttribute('aria-selected', 'true')

      await main.getByRole('button', { name: '+ Add to My List' }).click()
      const dialog = page.getByRole('dialog')
      await dialog.getByRole('radio', { name: realm.active, exact: true }).check()
      await dialog.getByRole('spinbutton', { name: realm.progress }).fill('3')
      await dialog.getByRole('button', { name: 'Add to my list' }).click()
      await expect(dialog).toBeHidden()

      const step = main.locator('.ip-step')
      await expect(step).toContainText(`${unit} 3`)
      await step.getByRole('button').last().click()
      await expect(step).toContainText(`${unit} 4`)
      await page.getByRole('button', { name: 'Undo' }).click()
      await expect(step).toContainText(`${unit} 3`)

      if (names.includes('ip-tab-episodes')) {
        await main.locator('#ip-tab-episodes').click()
        await main.getByRole('button', { name: 'Mark watched: episode 5', exact: true }).click()
        await expect(step).toContainText(`${unit} 5`)
        await main.getByRole('button', { name: 'Watched: episode 5', exact: true }).click()
        await expect(step).toContainText(`${unit} 4`)
      }
      // It is saved
      const place = names.includes('ip-tab-episodes') ? 4 : 3
      const api = { alfheim: 'anime', valhalla: 'manga', midgard: 'drama', jotunheim: 'screen' }[realm.key]
      await expect.poll(async () => {
        const res = await request.get(`${baseURL}/api/media/${api}`, { headers: { Authorization: `Bearer ${signedIn.token}` } })
        return (await res.json())[0][`${unit.toLowerCase()}s`].current
      }).toBe(place)
      await page.reload()
      await expect(step).toContainText(`${unit} ${place}`)
    })

    test('Story map: opened from Info, it keeps your place in My List', async ({ page, signedIn: _ }) => {
      const [unit, verb] = realm.active === 'Reading' ? ['chapter', 'Read'] : ['episode', 'Watched']
      await page.goto(`${realm.path}?page=Info&id=${realm.infoId}`)
      await page.getByRole('link', { name: 'Story map' }).click()
      await expect(page).toHaveURL(new RegExp(`page=Story.*id=${realm.infoId}`))
      const main = page.getByRole('main')
      await expect(main.getByRole('heading', { level: 1 })).toBeVisible()
      await expect(main.getByText(/^0 of 2 shores reached/)).toBeVisible()

      const board = main.locator('.sm-board')
      await board.getByRole('button', { name: `Start ${realm.active.toLowerCase()}` }).click()
      await board.getByRole('button', { name: `${verb} ${unit} 1`, exact: true }).click()
      await expect(board).toContainText(new RegExp(`${verb} 1 of \\d+`))
      await board.getByRole('button', { name: `${verb} ${unit} 2`, exact: true }).click()
      await expect(board).toContainText(new RegExp(`${verb} 2 of \\d+`))
      await board.getByRole('button', { name: 'Undo' }).click()
      await expect(board).toContainText(new RegExp(`${verb} 1 of \\d+`))

      // It is saved: still there after a reload, and in My List
      await page.reload()
      await expect(board).toContainText(new RegExp(`${verb} 1 of \\d+`))
      await page.goto(`${realm.path}?page=My+List`)
      await expect(main.getByRole('row').filter({ hasText: /1\s*\/\s*\d+/ })).toHaveCount(1)
    })

    test('people and characters share one layout, and a wrong link says so', async ({ page, signedIn: _ }) => {
      const main = page.getByRole('main')
      for (const [kind, id] of [['Person', realm.personId], ['Character', realm.characterId]]) {
        if (!id) continue // TMDB has no character pages
        await page.goto(`${realm.path}?page=${kind}&id=${id}`)
        await expect(main.getByRole('heading', { level: 1 })).toHaveCount(1)
        await expect(main.locator('.ip-door img')).toBeVisible()
        await expect(main.locator('dt', { hasText: 'Birthday' })).toBeVisible()
        await expect(main.locator('.ip-story')).toContainText('used by the end-to-end tests')
        for (const tab of (await main.getByRole('tab').all()).slice(1)) {
          await tab.click()
          await expect(main.getByRole('tabpanel').locator('.ip-card').first()).toBeVisible()
        }
        if (await main.getByRole('tab').count()) await main.getByRole('tab').first().click()

        // Their work, newest first; a heading sorts by it
        const table = main.getByRole('table').first()
        const years = async () => (await table.locator('td.is-year').allTextContents()).map(y => Number(y) || 9999)
        const newest = await years()
        expect(newest).toEqual([...newest].sort((a, b) => b - a))
        await table.getByRole('button', { name: 'Year' }).click()
        await table.getByRole('button', { name: 'Year' }).click()
        await expect(table.getByRole('columnheader', { name: 'Year' })).toHaveAttribute('aria-sort', 'ascending')
        const oldest = await years()
        expect(oldest).toEqual([...oldest].sort((a, b) => a - b))

        await table.getByRole('row').nth(1).getByRole('link').first().click()
        await expect(page).toHaveURL(/page=Info/)
        await page.goBack()
        await expect(table).toBeVisible()
      }
      await page.goto(`${realm.path}?page=Person&id=nobody`)
      await expect(page.getByRole('alert').or(page.getByRole('heading', { name: 'This link leads nowhere' }))).toBeVisible()
    })

    test('a person: + plans a title, Undo takes it out, and yours can be shown alone', async ({ page, signedIn: _ }) => {
      const plan = realm.active === 'Reading' ? 'Plan to Read' : 'Plan to Watch'
      const main = page.getByRole('main')
      await page.goto(`${realm.path}?page=Person&id=${realm.personId}`)
      const adds = main.getByRole('button', { name: `to ${plan}` })
      const onList = main.locator('.pr-tally button')
      await expect(onList).toContainText('0')
      if (realm.personId < 80000) { // TMDB: none for a title of the other realm
        const rows = await main.locator('tbody tr').count()
        await expect(adds.first()).toBeVisible()
        expect(await adds.count()).toBeLessThan(rows)
      }
      await expect(onList).toBeDisabled()

      const title = (await adds.first().getAttribute('aria-label')).replace(/^Add | to Plan to \w+$/g, '')
      const add = main.getByRole('button', { name: `Add ${title} to ${plan}`, exact: true }).first()
      const planned = main.getByRole('button', { name: `${title}: ${plan}. Edit it` }).first()
      await add.click()
      await expect(planned).toBeVisible()
      await expect(onList).toContainText('1')
      await page.getByRole('button', { name: 'Undo' }).click()
      await expect(add).toBeVisible()
      await expect(onList).toContainText('0')

      // Added again it is saved, and the page can show just those
      await add.click()
      await expect(planned).toBeVisible()
      await page.reload()
      await expect(planned).toBeVisible()
      await onList.click()
      await expect(onList).toHaveAttribute('aria-pressed', 'true')
      await expect(adds).toHaveCount(0)
      await planned.click()
      await expect(page.getByRole('dialog')).toBeVisible()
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
      await expect(main.getByRole('heading', { level: 1, name: new RegExp(`^${escape(realm.title)}`) })).toBeVisible()

      // Add it with a status, progress and score
      await main.getByRole('button', { name: '+ Add to My List' }).click()
      let dialog = page.getByRole('dialog')
      await dialog.getByRole('radio', { name: realm.active, exact: true }).check()
      await dialog.getByRole('spinbutton', { name: realm.progress }).fill('3')
      await dialog.getByRole('slider', { name: 'My score' }).fill('8')
      await dialog.getByRole('button', { name: 'Add to my list' }).click()
      await expect(dialog).toBeHidden()
      await expect(main.getByRole('button', { name: new RegExp(`^${realm.active} · Edit`) })).toBeVisible()

      await expect(main.getByRole('button', { name: /^My score: 8 out of 10/ })).toBeVisible()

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
      // Pointing tries a score on, a click keeps it, and moving away puts it back
      const line = dialog.locator('.sp-line'), ring = dialog.locator('.sp-now').getByRole('img')
      await line.scrollIntoViewIfNeeded()
      const box = await line.boundingBox()
      const at = points => [box.x + box.width * (20 + points * 36) / 400, box.y + box.height / 2]
      await page.mouse.move(...at(6.5))
      await expect(ring).toHaveAccessibleName(/^6.5 out of 10/)
      await page.mouse.move(box.x + 20, box.y - 60)
      await expect(ring).toHaveAccessibleName(/^8 out of 10/)
      await page.mouse.click(...at(9))
      await expect(dialog.getByRole('slider', { name: 'My score' })).toHaveValue('9')
      await dialog.getByRole('button', { name: 'Save changes' }).click()
      await expect(dialog).toBeHidden()
      await expect(row).toContainText(/5\s*\/\s*\d+/)
      await expect(row.getByRole('img', { name: /^9 out of 10/ })).toBeVisible()

      // Delete it (two taps), then Undo brings it back
      await row.getByRole('button', { name: `Edit ${realm.title}` }).click()
      dialog = page.getByRole('dialog')
      await dialog.getByRole('button', { name: 'Delete', exact: true }).click()
      await dialog.getByRole('button', { name: 'Tap again to delete' }).click()
      await expect(dialog).toBeHidden()
      await expect(row).toHaveCount(0)
      await page.getByRole('button', { name: 'Undo' }).click()
      await expect(row).toBeVisible()
      await expect(row).toContainText(/5\s*\/\s*\d+/)

      // The Archive's card for it says it's in the list
      await page.goto(`${realm.path}?page=Archive&tab=popular`)
      const card = page.locator(`.ar-card[href*="id=${realm.infoId}"]`)
      const more = page.getByRole('button', { name: /^Show more/ })
      await expect(page.locator('.ar-card').first()).toBeVisible()
      for (let i = 0; i < 6 && !(await card.count()); i++) {
        const shown = await page.locator('.ar-card').count()
        await more.click()
        await expect.poll(() => page.locator('.ar-card').count()).toBeGreaterThan(shown)
      }
      await expect(card.first()).toHaveAccessibleName(`${realm.title}, in your list: ${realm.active}`)
      await expect(card.first().locator('.ar-badge').nth(1)).toBeVisible()
    })
  })
}
