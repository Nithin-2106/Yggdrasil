import { test, expect, readCode } from './fixtures/test.js'

// The hidden fifth door: a crack in the hall's floor, a stone, a word.
const WORD = 'quiet-river'
const crack = page => page.getByRole('button', { name: 'A crack in the floor' })
const stone = page => page.getByRole('dialog', { name: 'The stone' })
const door = page => page.getByRole('button', { name: 'Helheim', exact: true })

async function toHall(page) {
  await page.addInitScript(() => sessionStorage.setItem('ygg:landing-phase', 'realms'))
  await page.goto('/')
  await expect(page.locator('.ygg-doors[data-ready="true"]')).toBeAttached()
}
// Held until the stone has risen (the drawing code may still be on its way)
async function raise(page) {
  await expect(async () => {
    await crack(page).hover()
    await page.mouse.down()
    try { await expect(stone(page)).toBeVisible({ timeout: 4000 }) } finally { await page.mouse.up() }
  }).toPass({ timeout: 20_000 })
}
async function say(page, word, button) {
  await stone(page).getByRole('textbox').or(stone(page).locator('input')).first().fill(word)
  await stone(page).getByRole('button', { name: button }).click()
}
const chooseWord = async (page, word) => { await say(page, word, 'Go on'); await expect(stone(page)).toContainText('Say it again'); await say(page, word, 'Carve it') }
const hasWord = (request, account, word = WORD) => request.put('/api/account/gate', { data: { word }, headers: { authorization: `Bearer ${account.token}` } })

test('there is no crack for someone who is not signed in, and no such page', async ({ page }) => {
  await toHall(page)
  await expect(crack(page)).toHaveCount(0)
  await page.goto('/helheim')
  await expect(page.getByRole('heading', { name: 'No road leads here' })).toBeVisible()
})

test('a first word is chosen, the door opens, and a refresh forgets it all', async ({ page, signedIn }) => {
  expect(signedIn.token).toBeTruthy()
  await toHall(page)
  await crack(page).click() // a short press does nothing
  await expect(stone(page)).toHaveCount(0)
  await raise(page)
  await expect(stone(page)).toContainText('Choose a word')
  await chooseWord(page, WORD)
  await door(page).click({ timeout: 15_000 })
  await expect(page).toHaveURL(/\/helheim$/)
  await expect(page.getByRole('heading', { name: 'Helheim', level: 1 })).toBeVisible()
  await expect(page).toHaveTitle('Yggdrasil')
  await page.reload()
  await expect(crack(page)).toBeVisible()
  await expect(page).toHaveURL(/\/$/)
  await page.goto('/helheim')
  await expect(page.getByRole('heading', { name: 'No road leads here' })).toBeVisible()
})

test('leaving for another realm closes it behind you', async ({ page, request, signedIn }) => {
  await hasWord(request, signedIn)
  await toHall(page)
  await raise(page)
  await say(page, WORD, 'Speak')
  await door(page).click({ timeout: 15_000 })
  await page.getByRole('navigation', { name: 'Other realms' }).getByRole('button', { name: 'Midgard' }).click()
  await expect(page.getByRole('heading', { name: 'DASHBOARD', level: 1 })).toBeVisible()
  await page.goBack()
  await expect(crack(page)).toBeVisible()
  await expect(door(page)).toHaveCount(0)
})

test('sealing the gate, stepping back and Escape all put the crack back', async ({ page, request, signedIn }) => {
  await hasWord(request, signedIn)
  await toHall(page)
  await raise(page)
  await stone(page).getByRole('button', { name: 'Step back' }).click()
  await expect(stone(page)).toHaveCount(0)
  await raise(page)
  await page.keyboard.press('Escape')
  await expect(stone(page)).toHaveCount(0)
  await expect(page.getByRole('heading', { name: 'Choose Your Realm' })).toBeVisible()
  await raise(page)
  await say(page, WORD, 'Speak')
  await expect(door(page)).toBeVisible({ timeout: 15_000 })
  await page.getByRole('button', { name: 'Seal the gate' }).click()
  await expect(door(page)).toHaveCount(0)
  await expect(page.getByRole('button', { name: /^Midgard, / })).toBeVisible()
})

test('five wrong words turn the crack cold, and it stays cold after a refresh', async ({ page, request, signedIn }) => {
  await hasWord(request, signedIn)
  for (let i = 0; i < 4; i++) await request.post('/api/account/gate', { data: { word: 'wrong' }, headers: { authorization: `Bearer ${signedIn.token}` } })
  await toHall(page)
  await raise(page)
  await say(page, 'wrong', 'Speak')
  await expect(page.getByText('The crack has gone cold.')).toBeVisible()
  await page.reload()
  await expect(page.locator('.ygg-doors[data-ready="true"]')).toBeAttached()
  await expect(async () => {
    await crack(page).hover()
    await page.mouse.down()
    try { await expect(page.getByText('The crack is cold. Come back later.')).toBeVisible({ timeout: 4000 }) } finally { await page.mouse.up() }
  }).toPass({ timeout: 20_000 })
  await expect(stone(page)).toHaveCount(0)
})

test('a forgotten word is replaced by an emailed code', async ({ page, request, baseURL, signedIn }) => {
  await hasWord(request, signedIn)
  await toHall(page)
  await raise(page)
  const after = Date.now()
  await stone(page).getByRole('button', { name: 'Forgotten?' }).click()
  await expect(stone(page)).toContainText('The code')
  const code = await readCode(request, baseURL, signedIn.email, { after })
  await say(page, code === '000000' ? '111111' : '000000', 'Go on')
  await chooseWord(page, 'new-river')
  await expect(stone(page)).toContainText('That code isn’t right')
  await say(page, code, 'Go on')
  await chooseWord(page, 'new-river')
  await expect(door(page)).toBeVisible({ timeout: 15_000 })
})
