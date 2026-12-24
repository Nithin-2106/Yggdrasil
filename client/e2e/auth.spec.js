import { randomUUID } from 'node:crypto'
import { test, expect, readCode } from './fixtures/test.js'

const wrongCode = code => code.replace(/^\d/, d => String((Number(d) + 1) % 10))

test('sign up with an emailed code, sign out, sign back in', async ({ page, request, baseURL }) => {
  const id = randomUUID().slice(0, 8)
  const user = { name: `Skald ${id}`, email: `skald-${id}@example.test`, password: `long-pass-${id}` }

  await page.goto('/profile')
  await page.getByRole('tab', { name: 'Register' }).click()
  await page.getByRole('textbox', { name: 'Username' }).fill(user.name)
  await page.getByRole('textbox', { name: 'Email' }).fill(user.email)
  await page.getByRole('textbox', { name: 'Password', exact: true }).fill(user.password)
  await page.getByRole('textbox', { name: 'Confirm' }).fill(user.password)
  await page.getByRole('button', { name: 'Create account' }).click()

  // Step 2: the code the (fake) mail service received
  await expect(page.getByText(`We sent a 6-digit code to ${user.email}`)).toBeVisible()
  const code = await readCode(request, baseURL, user.email)
  const codeBox = page.getByRole('textbox', { name: '6-digit code' })

  // A wrong code is refused with the number of tries left...
  await codeBox.fill(wrongCode(code))
  await expect(page.getByRole('alert')).toContainText('That code isn’t right')

  // ...and the right one creates the account, signs in and returns to the tree.
  await codeBox.fill(code)
  await expect(page.getByRole('button', { name: `Your profile, ${user.name}` })).toBeVisible()
  await expect(page).toHaveURL(/\/$/)
  await expect.poll(() => page.evaluate(() => !!localStorage.getItem('mimir_token'))).toBe(true)

  // Signing out (from the profile) takes two taps.
  await page.getByRole('button', { name: `Your profile, ${user.name}` }).click()
  await expect(page).toHaveURL(/\/profile$/)
  await page.getByRole('button', { name: 'Sign out', exact: true }).click()
  await page.getByRole('button', { name: 'Tap again to sign out' }).click()
  await expect(page).toHaveURL(/\/$/)
  await expect.poll(() => page.evaluate(() => localStorage.getItem('mimir_token'))).toBeNull()

  // Wrong password, then the right one.
  await page.goto('/profile')
  await page.getByRole('textbox', { name: 'Email' }).fill(user.email)
  await page.getByRole('textbox', { name: 'Password', exact: true }).fill(`${user.password}-nope`)
  await page.getByRole('button', { name: 'Sign in', exact: true }).click()
  await expect(page.getByRole('alert')).toContainText('Invalid email or password')

  await page.getByRole('textbox', { name: 'Password', exact: true }).fill(user.password)
  await page.getByRole('button', { name: 'Sign in', exact: true }).click()
  await expect(page.getByRole('button', { name: `Your profile, ${user.name}` })).toBeVisible()
  await expect.poll(() => page.evaluate(() => !!localStorage.getItem('mimir_token'))).toBe(true)
})

test('a saved login opens straight into the profile', async ({ page, signedIn }) => {
  await page.goto('/profile')
  await expect(page.getByRole('button', { name: 'Sign out', exact: true })).toBeVisible()
  await expect(page.getByText(signedIn.username).first()).toBeVisible()
})
