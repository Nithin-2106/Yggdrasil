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
      await expect(page.getByRole('main').getByRole('heading', { level: 2, name: new RegExp(`^${realm.title.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`) })).toBeVisible()
      await expect(page.getByRole('button', { name: '+ Add to My List' })).toBeVisible()
      await expectNoSideways(page)

      await page.goto(`${realm.path}?page=Story&id=${realm.infoId}`)
      await expect(page.locator('.sm-board').getByRole('button', { name: /^Start / })).toBeInViewport()
      await expectNoSideways(page)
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
