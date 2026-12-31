import { test, expect } from './fixtures/test.js'

const SON = 40001, LEE = 40003 // Korean-born in the fixtures' credits
const noSideways = page => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
const seats = page => page.locator('.lg-seat .lg-plate > b')
const change = async (request, baseURL, token, data) => {
  const r = await request.put(`${baseURL}/api/account/legends`, { headers: { Authorization: `Bearer ${token}` }, data })
  expect(r.ok(), await r.text()).toBe(true)
  return r.json()
}
const seat = (id, name, list = 'Korean-f') => ({ do: 'seat', list, id, name, photo: `https://image.tmdb.org/t/p/w500/e2e-person-${id}.jpg` })

test('Legends: fill a seat, read about them, give a title, and bench with Undo', async ({ page, signedIn: _ }) => {
  await page.goto('/legends')
  await expect(page.getByRole('heading', { name: 'Legends', level: 1 })).toBeVisible()
  await page.getByRole('button', { name: 'Add actress to Top 10 slot 1', exact: true }).click()
  const picker = page.getByRole('dialog')
  await picker.getByRole('textbox').fill('Son Ye-jin')
  await picker.getByText('Son Ye-jin', { exact: true }).first().click()
  await expect(seats(page)).toHaveText(['Son Ye-jin'])

  const about = page.getByRole('region', { name: 'Son Ye-jin' }).or(page.locator('.ip-card', { has: page.locator('.lg-person') })).first()
  await expect(about.getByText('12 April')).toBeVisible()
  await about.getByRole('button', { name: /(Change|Choose a) title/ }).click()
  await page.getByRole('dialog').getByLabel('Or write your own').fill('Keeper of the Northern Fire')
  await page.getByRole('dialog').getByRole('button', { name: 'Use it' }).click()
  await expect(page.locator('.lg-first q')).toHaveText('Keeper of the Northern Fire')
  await about.getByLabel('Why you love them').fill('For every ending')
  await about.getByLabel('Why you love them').press('Tab')

  await about.getByRole('button', { name: 'Move to the bench' }).click()
  await expect(seats(page)).toHaveCount(0)
  await expect(page.locator('.lg-bench').getByText('Son Ye-jin')).toBeVisible()
  await page.getByRole('button', { name: 'Undo' }).click()
  await expect(seats(page)).toHaveText(['Son Ye-jin'])

  // Taken off the bench, and back on it with Undo
  await about.getByRole('button', { name: 'Move to the bench' }).click()
  await expect(seats(page)).toHaveCount(0)
  await about.getByRole('button', { name: 'Remove', exact: true }).click()
  await expect(page.locator('.lg-bench').getByText('Son Ye-jin')).toHaveCount(0)
  await page.getByRole('button', { name: 'Undo' }).click()
  await page.locator('.lg-bench').getByRole('button', { name: 'Give Son Ye-jin a seat' }).click()
  await expect(seats(page)).toHaveText(['Son Ye-jin'])

  // A title of theirs hidden from the journey
  const road = page.getByRole('region', { name: 'Journey' }), before = await road.getByRole('listitem').count()
  await road.getByRole('button', { name: 'Hide titles' }).click()
  const hide = road.getByRole('button', { name: /^Hide (?!titles)/ }).first()
  expect((await hide.boundingBox()).width).toBeGreaterThanOrEqual(44)
  await hide.click()
  await expect(road.getByRole('listitem')).toHaveCount(before - 1)

  // Kept on the server
  await page.reload()
  await expect(page.locator('.lg-first q')).toHaveText('Keeper of the Northern Fire')
  await expect(page.getByLabel('Why you love them')).toHaveValue('For every ending')
})

test('Legends: your own photo, planning a title, and past rankings', async ({ page, request, baseURL, signedIn }) => {
  await change(request, baseURL, signedIn.token, seat(SON, 'Son Ye-jin'))
  await change(request, baseURL, signedIn.token, seat(LEE, 'Lee Ji-eun'))
  await page.goto('/legends?list=Korean-f')
  await expect(seats(page)).toHaveText(['Son Ye-jin', 'Lee Ji-eun'])

  await page.getByRole('button', { name: 'Change photo' }).click()
  const png = await page.evaluate(() => { const c = document.createElement('canvas'); c.width = 80; c.height = 60; c.getContext('2d').fillRect(0, 0, 80, 60); return c.toDataURL('image/png').split(',')[1] })
  await page.getByLabel('Upload your own').setInputFiles({ name: 'me.png', mimeType: 'image/png', buffer: Buffer.from(png, 'base64') })
  await page.getByRole('button', { name: 'Use this photo' }).click()
  await expect(page.locator('.lg-seat img').first()).toHaveAttribute('src', /^\/api\/account\/photo\?id=[0-9a-f]{32}$/)

  const plan = page.locator('.lg-next').getByRole('button', { name: /^Plan to watch/ }).first()
  const title = (await plan.getAttribute('aria-label')).replace('Plan to watch ', '')
  await plan.click()
  await expect(page.getByRole('link', { name: `${title} is in your plan` })).toBeVisible()

  await page.getByRole('link', { name: 'Past rankings' }).click()
  await expect(page.getByRole('heading', { name: 'Past rankings', level: 1 })).toBeVisible()
  await expect(page.getByText('Your first list was saved')).toBeVisible()
  await page.getByRole('button', { name: /Lee Ji-eun/ }).first().click()
  await expect(page.getByRole('heading', { name: 'Lee Ji-eun' })).toBeVisible()
  await page.goBack()
  await expect(seats(page)).toHaveCount(2)
  await page.setViewportSize({ width: 375, height: 812 })
  expect(await noSideways(page)).toBeLessThanOrEqual(0)
})

test('Legends: added from their own page, and shown to others only when you choose', async ({ page, request, baseURL, signedIn }) => {
  await page.goto(`/midgard?page=Person&id=${SON}`)
  await page.getByRole('button', { name: 'Add to Legends' }).click()
  const ask = page.getByRole('dialog', { name: 'Add Son Ye-jin to Legends' })
  await ask.getByRole('radio', { name: 'Korean' }).click()
  await ask.getByRole('radio', { name: 'Actresses' }).click()
  await ask.getByRole('button', { name: 'Add them' }).click()
  await expect(page.getByRole('link', { name: 'No. 1 in your Korean actresses' })).toHaveAttribute('href', `/legends?list=Korean-f&who=${SON}`)

  const open = await request.put(`${baseURL}/api/account/profile`, { headers: { Authorization: `Bearer ${signedIn.token}` }, data: { isPublic: true } })
  expect(open.ok()).toBe(true)
  const shared = async () => (await (await request.get(`${baseURL}/api/u/${encodeURIComponent(signedIn.username)}`)).json()).top10.legends
  expect(await shared()).toBeUndefined()
  await page.goto('/account')
  await page.getByRole('switch', { name: 'Show your Legends on it' }).click()
  await expect(page.getByText('Your Legends are on your public page.')).toBeVisible()
  expect((await shared())['Korean-f'][0].title).toBe('Son Ye-jin')
  await page.goto(`/u/${encodeURIComponent(signedIn.username)}`)
  await expect(page.getByRole('link', { name: /Son Ye-jin/ })).toHaveAttribute('href', `/midgard?page=Person&id=${SON}`)
})

test('Legends: says so when it cannot be loaded, and Try again brings it back', async ({ page, request, baseURL, signedIn, allowConsole }) => {
  allowConsole.push(/500/)
  await change(request, baseURL, signedIn.token, seat(SON, 'Son Ye-jin'))
  let broken = true
  await page.route('**/api/account/legends', route => (broken ? route.fulfill({ status: 500, json: { message: 'no' } }) : route.fallback()))
  await page.goto('/legends')
  await expect(page.getByRole('alert')).toContainText('Your data is safe')
  broken = false
  await page.getByRole('button', { name: 'Try again' }).click()
  await expect(seats(page)).toHaveText(['Son Ye-jin'])
})
