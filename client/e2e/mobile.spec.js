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

    test('the menu’s search scrolls above the keyboard', async ({ page }) => {
      await page.goto(realm.path)
      await page.getByRole('button', { name: 'Open menu' }).click()
      const menu = page.getByRole('dialog', { name: `${realm.name} menu` })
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

    test('the phone menu opens and navigates', async ({ page }) => {
      await page.goto(realm.path)
      await page.getByRole('button', { name: 'Open menu' }).click()
      const menu = page.getByRole('dialog', { name: `${realm.name} menu` })
      await expect(menu).toBeVisible()
      await menu.getByRole('link', { name: 'Archive', exact: true }).click()
      await expect(page).toHaveURL(/page=Archive/)
      await expect(menu).toBeHidden()
      await expect(page.getByRole('heading', { name: 'ARCHIVE', level: 1 })).toBeVisible()
      await expect(page.locator('.ar-card').first()).toBeVisible()
      await expectNoSideways(page)
    })
  })
}
