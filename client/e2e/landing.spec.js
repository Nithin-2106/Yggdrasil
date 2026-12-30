import { test, expect } from './fixtures/test.js'
import { REALMS } from './fixtures/realms.js'

test('landing page loads and offers the way in', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByRole('heading', { name: 'Yggdrasil', level: 1 })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Cross the Bifröst' })).toBeVisible()
})

test('Escape on the realm chooser goes back to the bridge', async ({ page }) => {
  await page.goto('/')
  const cross = page.getByRole('button', { name: 'Cross the Bifröst' })
  await cross.click()
  await expect(page.getByRole('region', { name: 'Choose a realm' }).getByRole('heading', { level: 2 })).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(cross).toBeFocused()
})

test('coming back from a realm returns to the hall, not the bridge', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Cross the Bifröst' }).click()
  const chooser = page.getByRole('region', { name: 'Choose a realm' })
  await expect(chooser.getByRole('heading', { level: 2 })).toBeFocused()
  await chooser.getByRole('button', { name: /^Alfheim, / }).click()
  await expect(page.getByRole('heading', { name: 'DASHBOARD', level: 1 })).toBeVisible()
  await page.goBack()
  await expect(chooser.getByRole('button', { name: /^Alfheim, / })).toBeVisible()
  await page.getByRole('button', { name: 'Back to the bridge' }).click()
  await expect(page.getByRole('button', { name: 'Cross the Bifröst' })).toBeFocused()
})

test('the way in works on a device that cannot draw the scene', async ({ page }) => {
  await page.addInitScript(() => {
    const getContext = HTMLCanvasElement.prototype.getContext
    HTMLCanvasElement.prototype.getContext = function (type, ...rest) {
      return type === 'webgl2' ? null : getContext.call(this, type, ...rest)
    }
  })
  await page.goto('/')
  await expect(page.locator('.ygg-bifrost[data-state="plain"]')).toBeAttached()
  await page.getByRole('button', { name: 'Cross the Bifröst' }).click()
  await expect(page.getByRole('region', { name: 'Choose a realm' }).getByRole('heading', { level: 2 })).toBeFocused()
})

test('a click while walking into a realm goes straight there', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Cross the Bifröst' }).click()
  const chooser = page.getByRole('region', { name: 'Choose a realm' })
  await expect(chooser.getByRole('heading', { level: 2 })).toBeFocused()
  await expect(chooser.locator('.ygg-doors[data-ready="true"]')).toBeAttached()
  await chooser.getByRole('button', { name: /^Midgard, / }).click()
  // (a device too slow for the walk is there already)
  await page.waitForTimeout(400)
  if (await page.locator('.ygg.is-entering').count()) await page.mouse.click(20, 400)
  await expect(page).toHaveURL(/\/midgard$/, { timeout: 1500 })
})

for (const realm of REALMS) {
  test(`realm chooser reaches the ${realm.name} dashboard`, async ({ page }) => {
    await page.goto('/')
    await page.getByRole('button', { name: 'Cross the Bifröst' }).click()
    const chooser = page.getByRole('region', { name: 'Choose a realm' })
    // The chooser takes clicks once its title has focus (end of the transition).
    await expect(chooser.getByRole('heading', { level: 2 })).toBeFocused()
    await chooser.getByRole('button', { name: new RegExp(`^${realm.name}, `) }).first().click()
    await expect(page).toHaveURL(new RegExp(`${realm.path}$`))
    await expect(page.getByRole('navigation', { name: `${realm.name} navigation` })).toBeVisible()
    await expect(page.getByRole('heading', { name: 'DASHBOARD', level: 1 })).toBeVisible()
    await expect(page.getByRole('region', { name: realm.spotlight })).toBeVisible()
  })
}
