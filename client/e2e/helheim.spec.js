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
  await expect(page.getByRole('heading', { name: 'DASHBOARD', level: 1 })).toBeVisible()
  await expect(page.locator('.hel-root')).toBeVisible()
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
  await expect(page.locator('.hel-root')).toBeVisible()
  await page.evaluate(() => { window.history.pushState(null, '', '/midgard'); window.dispatchEvent(new PopStateEvent('popstate', { state: null })) })
  await expect(page.getByRole('navigation', { name: 'Midgard navigation' })).toBeVisible() // (Helheim has a Dashboard too)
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

// ── Inside ──────────────────────────────────────────────────────────────────
async function enter(page, request, account) {
  await hasWord(request, account)
  await toHall(page)
  await raise(page)
  await say(page, WORD, 'Speak')
  await door(page).click({ timeout: 15_000 })
  await expect(page.locator('.hel-root')).toBeVisible()
}
const walk = (page, to) => page.evaluate(t => { window.history.pushState(null, '', t); window.dispatchEvent(new PopStateEvent('popstate', { state: null })) }, to)
const box = (page, name) => page.locator(`[data-box="${name}"]`)
/** Most popular asks for its list once it is nearly in view. */
const popular = async page => {
  await expect(() => box(page, 'popular').scrollIntoViewIfNeeded({ timeout: 1000 })).toPass()
  return box(page, 'popular')
}
const show = (page, name) => page.getByRole('group', { name: 'Show', exact: true }).getByRole('button', { name: new RegExp(`^${name}`) })

test('inside: real lists of films and series, a list of its own, and nothing left behind', async ({ page, request, signedIn }) => {
  test.slow()
  await enter(page, request, signedIn)
  await expect(await popular(page)).toContainText('Lantern House')
  await expect(page.locator('main')).not.toContainText('Lantern Barred')
  await expect(page.getByRole('group', { name: 'Show', exact: true })).toHaveCount(0)
  for (const gone of ['This week', 'Currently watching', 'Coming soon']) await expect(page.getByRole('heading', { name: gone })).toHaveCount(0)

  // Archive: four tabs, and a language to choose
  await walk(page, '/helheim?page=Archive')
  await expect(page.getByRole('group', { name: 'Show' }).getByRole('button')).toHaveText([/Trending/, /Popular/, /Top Rated/, /Recent/])
  await walk(page, '/helheim?page=Archive&tab=popular&lang=ko')
  await expect(page.getByRole('link', { name: 'Lantern House', exact: true })).toBeVisible()
  await expect(page.getByRole('link', { name: 'Salt and Silk', exact: true })).toHaveCount(0)
  await page.getByRole('button', { name: 'Clear' }).click()
  await expect(page.getByRole('link', { name: 'Salt and Silk', exact: true })).toBeVisible()

  // Search: its own titles only, and never a barred one
  const field = page.getByRole('combobox', { name: 'Search Helheim' })
  await field.fill('lantern')
  await field.press('Enter')
  const cards = page.locator('.se-grid')
  await expect(cards).toContainText('Lantern House')
  await expect(page.locator('main')).not.toContainText(/Lantern (Barred|Untold|Brothers)/)
  await cards.getByRole('link', { name: /^Lantern House(?!:)/ }).first().click()
  await expect(page.getByRole('heading', { name: 'Lantern House', level: 1 })).toBeVisible()

  // Add it, and find it in the list
  await page.getByRole('button', { name: '+ Add to My List' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Add to my list' }).click()
  await expect(page.getByRole('dialog')).toBeHidden()
  await page.getByRole('navigation').getByRole('link', { name: 'My List' }).first().click()
  await expect(page.locator('.ml-hall')).toContainText('Lantern House')
  await expect(show(page, 'Movies')).toContainText('1')
  await show(page, 'Series').click()
  await expect(page.locator('.ml-hall')).not.toContainText('Lantern House')

  // Nothing of it anywhere else
  const auth = { headers: { authorization: `Bearer ${signedIn.token}` } }
  for (const at of ['media/drama', 'media/screen', 'account/history', 'account/summary', 'account/export']) expect(await (await request.get(`/api/${at}`, auth)).text()).not.toContain('Lantern')
  await page.getByRole('main').getByRole('button', { name: 'Seal the gate' }).click()
  await expect(crack(page)).toBeVisible()
  await expect(page).toHaveURL(/\/$/)
  await expect.poll(() => page.evaluate(() => JSON.stringify([{ ...sessionStorage }, { ...localStorage }]))).not.toMatch(/hel(heim)?[:|-]|Lantern/)
  await page.goBack().catch(() => {})
  await expect(page.locator('.hel-root')).toHaveCount(0)
})

test('inside: a barred title has no page, and the Top 10 holds films and series together', async ({ page, request, signedIn }) => {
  await enter(page, request, signedIn)
  const slot = n => page.getByRole('button', { name: `Add title to Top 10 slot ${n}`, exact: true })
  for (const [n, title] of [[1, 'Lantern House'], [2, 'Lantern House: The Series']]) {
    await slot(n).click()
    const picker = page.getByRole('dialog', { name: /Top 10 slot/ })
    await picker.getByRole('textbox').fill('lantern')
    await picker.getByRole('button', { name: 'Search', exact: true }).click()
    await picker.getByText(title, { exact: true }).first().click()
    await expect(picker).toBeHidden()
    await expect(page.getByRole('link', { name: `${n}. ${title}`, exact: true })).toBeVisible()
  }
  for (const id of [91200, 91201, 91202]) {
    await walk(page, `/helheim?page=Info&id=${id}&kind=movie`)
    await expect(page.getByRole('heading', { name: 'This link leads nowhere' })).toBeVisible()
  }
})
