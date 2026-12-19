import { test, expect } from './fixtures/test.js'
import { REALMS } from './fixtures/realms.js'

test('landing page loads and offers the way in', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByRole('heading', { name: 'Yggdrasil', level: 1 })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Enter the tree' })).toBeVisible()
})

for (const realm of REALMS) {
  test(`realm chooser reaches the ${realm.name} dashboard`, async ({ page }) => {
    await page.goto('/')
    await page.getByRole('button', { name: 'Enter the tree' }).click()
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
