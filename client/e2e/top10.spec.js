import { test, expect } from './fixtures/test.js'
import { REALMS } from './fixtures/realms.js'

for (const realm of REALMS) {
  test(`${realm.name}: a title added to a Top 10 slot shows on the dashboard`, async ({ page, signedIn: _ }) => {
    await page.goto(realm.path)
    // A filled slot is a link named "<rank>. <title>"
    const slot1 = page.getByRole('link', { name: `1. ${realm.top10Title}`, exact: true })
    await expect(page.getByRole('heading', { name: /^Top 10 /, level: 2 })).toBeVisible()
    await page.getByRole('button', { name: realm.top10Slot, exact: true }).click()

    const picker = page.getByRole('dialog', { name: /Top 10 slot 1$/ })
    await picker.getByRole('textbox').fill(realm.top10Query)
    await picker.getByRole('button', { name: 'Search', exact: true }).click()
    await picker.getByText(realm.top10Title, { exact: true }).first().click()
    await expect(picker).toBeHidden()

    await expect(slot1).toBeVisible()
    await expect(page.getByRole('button', { name: realm.top10Slot, exact: true })).toHaveCount(0)

    // Saved on the server, not just on screen
    await page.reload()
    await expect(slot1).toBeVisible()
  })
}
