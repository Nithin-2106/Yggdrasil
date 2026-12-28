import { randomUUID } from 'node:crypto'
import { test, expect, readCode } from './fixtures/test.js'

const wrongCode = code => code.replace(/^\d/, d => String((Number(d) + 1) % 10))

test('sign up with an emailed code, sign out, sign back in', async ({ page, request, baseURL }) => {
  const id = randomUUID().slice(0, 8)
  const user = { name: `Skald ${id}`, email: `skald-${id}@example.test`, password: `long-pass-${id}` }

  await page.goto('/profile')
  await page.getByRole('tab', { name: 'Create account' }).click()
  await page.getByRole('textbox', { name: 'Username' }).fill(user.name)
  await page.getByRole('textbox', { name: 'Email' }).fill(user.email)
  await page.getByRole('textbox', { name: 'Password', exact: true }).fill(user.password)
  await page.getByRole('textbox', { name: 'Password again' }).fill(user.password)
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

test('a forgotten password is replaced with an emailed code', async ({ page, account, request, baseURL }) => {
  const fresh = `${account.password}-new`
  const signupCodeAt = Date.now()
  // Asked to sign in on the way to a page of their own
  await page.goto('/account')
  await expect(page).toHaveURL(/\/profile$/)
  await page.getByRole('textbox', { name: 'Email' }).fill(account.email)
  await page.getByRole('button', { name: 'Forgot password?' }).click()
  await expect(page.locator('[aria-current="step"]')).toContainText('Your email')
  await expect(page.getByRole('textbox', { name: 'Email' })).toHaveValue(account.email)
  await page.getByRole('button', { name: 'Send reset code' }).click()

  await expect(page.locator('[aria-current="step"]')).toContainText('New password')
  const code = await readCode(request, baseURL, account.email, { after: signupCodeAt })
  await page.getByRole('textbox', { name: '6-digit code' }).fill(code)
  await page.getByRole('textbox', { name: 'New password' }).fill(fresh)
  await page.getByRole('textbox', { name: 'Password again' }).fill('not-the-same')
  await expect(page.getByText('These don’t match yet.')).toBeVisible()
  await page.getByRole('textbox', { name: 'Password again' }).fill(fresh)
  await page.getByRole('button', { name: 'Set new password' }).click()
  // Signed in, and back where they were going
  await expect(page).toHaveURL(/\/account$/)
  await expect(page.getByText(`Signed in as ${account.email}`)).toBeVisible()
})

test('someone without an account can look around first', async ({ page }) => {
  await page.goto('/profile')
  await page.getByRole('tab', { name: 'Sign in' }).press('ArrowRight')
  await expect(page.getByRole('heading', { name: 'Plant your tree' })).toBeVisible()
  await expect(page.getByRole('tab', { name: 'Create account' })).toBeFocused()
  await page.getByRole('link', { name: 'Explore without an account' }).click()
  await expect(page).toHaveURL(/\/$/)
})

test('a saved login opens straight into the profile', async ({ page, signedIn }) => {
  await page.goto('/profile')
  await expect(page.getByRole('button', { name: 'Sign out', exact: true })).toBeVisible()
  await expect(page.getByText(signedIn.username).first()).toBeVisible()
})
