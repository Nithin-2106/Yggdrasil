// Runs in the `mobile` project only (375×812 phone, see playwright.config.js).
import { test, expect } from './fixtures/test.js'
import { REALMS } from './fixtures/realms.js'

async function expectNoSideways(page) {
  await expect.poll(() => page.evaluate(() => ({
    page: document.documentElement.scrollWidth,
    body: document.body.scrollWidth,
    viewport: window.innerWidth,
  })).then(({ page: p, body, viewport }) => Math.max(p, body) - viewport), { message: 'horizontal overflow in px' }).toBeLessThanOrEqual(0)
}

for (const realm of REALMS) {
  test.describe(realm.name, () => {
    test('dashboard, My List and Info fit the phone screen', async ({ page, signedIn: _ }) => {
      await page.goto(realm.path)
      await expect(page.getByRole('region', { name: realm.spotlight }).getByRole('heading', { level: 2 }).first()).toBeVisible()
      await expect(page.getByRole('heading', { name: 'Explore', exact: true })).toBeAttached()
      await expectNoSideways(page)

      await page.goto(`${realm.path}?page=My+List`)
      await expect(page.getByRole('heading', { name: 'MY LIST', level: 1 })).toBeVisible()
      await expectNoSideways(page)

      await page.goto(`${realm.path}?page=Info&id=${realm.infoId}`)
      await expect(page.getByRole('main').getByRole('heading', { level: 1, name: new RegExp(`^${realm.title.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`) })).toBeVisible()
      await expect(page.getByRole('button', { name: '+ Add to My List' })).toBeVisible()
      await expectNoSideways(page)

      await page.goto(`${realm.path}?page=Story&id=${realm.infoId}`)
      await expect(page.locator('.sm-stops .sm-arch').first()).toBeInViewport()
      await expectNoSideways(page)
    })

    test('the search stays above the keyboard', async ({ page }) => {
      await page.goto(realm.path)
      await page.getByRole('navigation', { name: `${realm.name} navigation` }).getByRole('button', { name: /^Search/ }).click()
      const menu = page.getByRole('dialog', { name: /^Search/ })
      await expect(menu.getByRole('combobox')).toBeFocused()
      // A phone's keyboard leaves this much to see
      await page.evaluate(() => {
        Object.defineProperty(window.visualViewport, 'height', { get: () => 400 })
        window.visualViewport.dispatchEvent(new Event('resize'))
      })
      await menu.getByRole('combobox').fill('dashboard')
      await expect(menu.getByText('Pages', { exact: true })).toBeVisible()
      // The page asked for by name comes first, well above the keyboard
      await expect(menu.getByRole('option').first()).toContainText(`${realm.name} Dashboard`)
      const last = menu.getByRole('option').last()
      await last.scrollIntoViewIfNeeded()
      expect((await last.boundingBox()).y + 40).toBeLessThan(400)
      expect(await menu.evaluate(el => el.getBoundingClientRect().bottom)).toBeLessThanOrEqual(400)
    })

    test('leaving the search leaves no ring around its button, and the bars still hide', async ({ page }) => {
      await page.goto(realm.path)
      const dock = page.getByRole('navigation', { name: `${realm.name} navigation` })
      const button = dock.getByRole('button', { name: /^Search/ })
      const ring = () => button.evaluate(el => getComputedStyle(el).outlineStyle)
      await button.click()
      await page.keyboard.type('dash')
      await page.keyboard.press('Escape') // what a phone's Back does: no tap
      await expect(button).toBeFocused()
      expect(await ring()).toBe('none')
      await page.evaluate(() => { document.body.style.minHeight = '4000px'; window.scrollBy(0, 300) })
      await expect(dock).not.toBeInViewport()
      await page.evaluate(() => window.scrollTo(0, 0))
      // Someone who came by keyboard still sees where they are
      await page.keyboard.press('Tab')
      await page.keyboard.press('Shift+Tab')
      await page.keyboard.press('Enter')
      await page.keyboard.press('Escape')
      await expect(button).toBeFocused()
      expect(await ring()).toBe('solid')
    })

    test('the bars lead everywhere, and make way while you scroll', async ({ page }) => {
      await page.goto(realm.path)
      const dock = page.getByRole('navigation', { name: `${realm.name} navigation` })
      await expect(dock.getByRole('link', { name: 'Home' })).toHaveAttribute('aria-current', 'page')
      await dock.getByRole('link', { name: 'Archive', exact: true }).click()
      await expect(page).toHaveURL(/page=Archive/)
      await expect(page.getByRole('heading', { name: 'ARCHIVE', level: 1 })).toBeVisible()
      await expect(page.locator('.ar-card').first()).toBeVisible()
      await expectNoSideways(page)

      // Down the page they slide away, and a little way up they are back
      await page.evaluate(() => { document.body.style.minHeight = '4000px' })
      await page.evaluate(() => window.scrollBy(0, 300))
      await expect(dock).not.toBeInViewport()
      await page.evaluate(() => window.scrollBy(0, -60))
      await expect(dock).toBeInViewport({ ratio: 0.9 })

      await dock.getByRole('button', { name: 'More' }).click()
      const more = page.getByRole('dialog', { name: 'More' })
      await expect(more.getByRole('link', { name: 'Oracle' })).toBeVisible()
      await page.keyboard.press('Escape')
      await expect(more).toBeHidden()
      await dock.getByRole('button', { name: 'More' }).click()
      await more.getByRole('link', { name: /^Compare/ }).click()
      await expect(page).toHaveURL(/page=Compare/)
      await expect(more).toBeHidden()

      const other = realm.name === 'Alfheim' ? 'Midgard' : 'Alfheim'
      await page.getByRole('button', { name: `${realm.name}, change realm` }).click()
      await page.getByRole('dialog', { name: 'Change realm' }).getByRole('link', { name: new RegExp(`^${other}`) }).click()
      await expect(page.getByRole('navigation', { name: `${other} navigation` })).toBeVisible()
      await expect(page.getByRole('dialog')).toHaveCount(0)
    })
  })
}
