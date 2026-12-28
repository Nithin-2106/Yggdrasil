import { describe, expect, it } from 'vitest'
import { beginPatch, labelOf, leftOf, leftText, placeOf, placeSeasons, progressOf, sharedLabel, stepPatch, storyName, today, undoPatch } from '../storyModel'
import { actionFor, headline, planAllWords, readVoyage, shortWords } from '../voyage'
import { createSaveLine } from '../saveLine'
import { buildStory, fetchStory, hasStory } from '../anilistStory'

const part = (id, x = {}) => ({ key: `anime:${id}`, id, realm: 'anime', title: `T${id}`, label: `T${id}`, n: 12, mins: 24, out: true, ongoing: false, avail: null, ...x })
const entry = (status, current, total = 12, x = {}) => ({ _id: 'e', status, episodes: { current, total }, ...x })
const listOf = entries => ({ find: p => entries[p.id] || null })

describe('names', () => {
  it('drops the story’s name from a part, unless too little is left', () => {
    expect(labelOf('Demon Slayer: Swordsmith Village Arc', 'Demon Slayer')).toBe('Swordsmith Village Arc')
    expect(labelOf('Harry Potter and the Goblet of Fire', 'Harry Potter')).toBe('Goblet of Fire')
    expect(labelOf('Jujutsu Kaisen 0', 'Jujutsu Kaisen')).toBe('Jujutsu Kaisen 0')
    expect(labelOf('Something Else', 'Demon Slayer')).toBe('Something Else')
  })
  it('names the story after its best known season', () => {
    expect(storyName([{ title: 'Haikyu!! 2nd Season', popularity: 5, film: false }, { title: 'A film', popularity: 9, film: true }])).toBe('Haikyu!!')
  })
  it('gives two versions of a part the name they share', () => {
    expect(sharedLabel([{ label: 'The Movie: Mugen Train' }, { label: 'Mugen Train Arc' }])).toBe('Mugen Train')
  })
})

describe('your place', () => {
  it('stays on what you are watching, and points out a skipped part', () => {
    const places = [entry('Completed', 12), null, entry('Watching', 3), null].map((e, i) => [placeOf(part(i), e)])
    expect(progressOf(places)).toEqual({ states: ['f', '', 'w', ''], here: 2, done: 1, missing: [1, 3], passed: [1] })
  })
  it('ends on the last part when all is finished', () => {
    expect(progressOf([[placeOf(part(1), entry('Completed', 12))]])).toMatchObject({ here: 0, done: 1, missing: [], passed: [] })
  })
  const seasons = [1, 2, 3].map(s => part(9, { season: s, n: 10, out: s < 3 }))
  it('reads a show’s seasons from its one entry', () => {
    const states = e => placeSeasons(seasons, e).map(p => `${p.s}${p.at}`)
    expect(states(entry('Watching', 4, 10, { season: { current: 2, total: 2 } }))).toEqual(['f10', 'w4', '0'])
    // No season set: the episodes count across the show
    expect(states(entry('Watching', 14, 20))).toEqual(['f10', 'w4', '0'])
    expect(states(entry('Completed', 10, 10, { season: { current: 2, total: 2 } }))).toEqual(['f10', 'f10', '0'])
    expect(states(null)).toEqual(['0', '0', '0'])
  })
  it('says how long is left, or nothing when a length is unknown', () => {
    const at = (p, e) => leftText(leftOf([[p]], [[placeOf(p, e)]]))
    expect(at(part(1, { n: 24, mins: 60 }), entry('Watching', 10))).toBe('About 14 hours to the end.')
    expect(at(part(1, { mins: 0 }), null)).toBe('')
    expect(at(part(1, { realm: 'manga', n: 80 }), null)).toBe('About 80 chapters to the end.')
  })
})

describe('a step', () => {
  it('counts one more, finishes on the last, and can be undone', () => {
    const e = entry('Watching', 10, 12, { dateStarted: '2026-01-01' })
    expect(stepPatch(part(1), placeOf(part(1), e), e)).toEqual({ status: 'Watching', dateStarted: '2026-01-01', episodes: { current: 11, total: 12 } })
    const last = { ...e, episodes: { current: 11, total: 12 } }
    const patch = stepPatch(part(1), placeOf(part(1), last), last)
    expect(patch).toMatchObject({ status: 'Completed', dateCompleted: today(), episodes: { current: 12, total: 12 } })
    expect(undoPatch(last, patch)).toEqual({ status: 'Watching', dateCompleted: null, dateStarted: '2026-01-01', episodes: { current: 11, total: 12 } })
  })
  it('does not finish a show before its last season, nor one still running', () => {
    const e = entry('Watching', 9, 10, { season: { current: 1, total: 2 } })
    const s1 = part(9, { season: 1, n: 10 })
    expect(stepPatch(s1, { at: 9, n: 10 }, e, { ends: false, seasons: 2 })).toMatchObject({ status: 'Watching', season: { current: 1, total: 2 }, episodes: { current: 10, total: 10 } })
    expect(stepPatch(part(1, { ongoing: true }), { at: 11, n: 12 }, entry('Watching', 11)).status).toBe('Watching')
  })
  it('keeps your place when you pick a dropped title up again', () => {
    expect(beginPatch(part(1), entry('Dropped', 5))).toEqual({ status: 'Watching', dateStarted: today() })
    const s2 = entry('Dropped', 5, 10, { season: { current: 2, total: 3 } })
    expect(beginPatch(part(9, { season: 2, n: 10 }), s2, { seasons: 3 })).toEqual({ status: 'Watching', dateStarted: today() })
    expect(beginPatch(part(9, { season: 3, n: 10 }), s2, { seasons: 3 })).toMatchObject({ season: { current: 3, total: 3 }, episodes: { current: 0, total: 10 } })
  })
  it('keeps the total you typed when the part has none of its own', () => {
    expect(beginPatch(part(1, { n: null }), entry('Plan to Watch', 0, 40)).episodes).toEqual({ current: 0, total: 40 })
  })
  it('takes the finish date off when you set out again', () => {
    const e = entry('Completed', 10, 10, { season: { current: 1, total: 1 }, dateCompleted: '2026-01-01' })
    expect(beginPatch(part(9, { season: 2, n: 10 }), e, { seasons: 2 })).toMatchObject({ status: 'Watching', dateCompleted: null })
  })
})

describe('the voyage', () => {
  const story = { name: 'T', origin: null, parts: [[part(1)], [part(2, { n: 1 }), part(3)], [part(4)], [part(5, { out: false })]], side: [part(6, { kind: 'Recap' })] }
  it('offers the one thing to do with each part', () => {
    const v = readVoyage(story, listOf({ 1: entry('Completed', 12), 2: entry('Completed', 1, 1), 4: entry('Watching', 3) }))
    expect(headline(story, v, true)).toBe('2 of 4 shores reached. Now at T4.')
    expect(actionFor(v, story.parts[0][0])).toBe(null)
    expect(actionFor(v, story.parts[1][1]).label).toBe('Plan this')
    expect(actionFor(v, story.parts[2][0]).label).toBe('Watched episode 4')
    expect(actionFor(v, story.parts[3][0]).label).toBe('Plan this')
    expect(shortWords(v, story.parts[3], 3)).toBe('Not out yet')
    expect(planAllWords(story, v)).toBe('Plan the part you’re missing')
  })
  it('waits for the next episode of a season still running', () => {
    const running = { ...story, parts: [[part(1, { ongoing: true, avail: 3 })]] }
    expect(actionFor(readVoyage(running, listOf({ 1: entry('Watching', 3) })), running.parts[0][0])).toBe(null)
  })
})

describe('AniList stories', () => {
  const media = (id, x = {}) => ({ id, type: 'ANIME', format: 'TV', status: 'FINISHED', episodes: 12, duration: 24, popularity: 1000 - id, title: { english: `Saga Part ${id}` }, startDate: { year: 2000 + id }, coverImage: {}, relations: { edges: [] }, ...x })
  const link = (...edges) => ({ relations: { edges: edges.map(([relationType, node]) => ({ relationType, node })) } })
  const all = new Map([
    media(1, { title: { english: 'Saga' }, ...link(['SEQUEL', media(2)], ['SEQUEL', media(3, { format: 'MOVIE' })], ['SOURCE', media(50, { type: 'MANGA' })]) }),
    media(2, link(['PREQUEL', media(1)], ['ALTERNATIVE', media(3)], ['SEQUEL', media(4)], ['SUMMARY', media(9)])),
    media(3, { format: 'MOVIE', episodes: 1, ...link(['PREQUEL', media(1)], ['ALTERNATIVE', media(2)]) }),
    media(4, { ...link(['PREQUEL', media(2)]), coverImage: { large: 'https://s4.anilist.co/file/anilistcdn/media/anime/cover/medium/default.jpg' } }),
    media(9, link(['PARENT', media(1)])),
  ].map(m => [m.id, m]))
  const load = async ids => ids.map(id => all.get(id)).filter(Boolean)

  it('sorts the chain, pairs two versions and sets the rest aside', async () => {
    const s = await fetchStory(4, load)
    expect(s.name).toBe('Saga')
    expect(s.parts.map(p => p.map(x => x.id))).toEqual([[1], [2, 3], [4]])
    expect(s.origin).toMatchObject({ id: 50, realm: 'manga', label: 'The manga', abroad: true })
    expect(s.side.map(x => [x.id, x.kind])).toEqual([[9, 'Recap']])
    expect(s.parts[2][0].cover).toBe('')
  })
  it('opens the main story from a recap', async () => {
    expect((await fetchStory(9, load)).parts).toHaveLength(3)
  })
  it('tells a title that stands alone from a site that is down', async () => {
    expect(buildStory(new Map([[7, media(7)]]), 7)).toBe(null)
    expect(await fetchStory('abc', load)).toBe(null)
    await expect(fetchStory(1, async () => { throw new Error('down') })).rejects.toThrow('down')
  })
  it('knows from a title page whether there is a map', () => {
    expect(hasStory(all.get(4))).toBe(true)
    expect(hasStory({ ...media(7), ...link(['ADAPTATION', media(8, { type: 'MANGA' })]) })).toBe(false)
  })
})

describe('the save line', () => {
  const settle = () => new Promise(r => setTimeout(r, 5))
  const setUp = save => {
    const shown = [], notes = [], line = createSaveLine(), list = { show: e => shown.push(e.at), save }
    return { shown, notes, press: at => line.edit(list, { _id: 'e', at: at - 1 }, { at }, { text: `saved ${at}` }, n => notes.push(n?.text)) , line }
  }
  it('saves every quick press in turn, and never shows an older count again', async () => {
    const sent = []
    const { shown, notes, press } = setUp(async (e, p) => { sent.push(p.at); return { _id: 'e', at: p.at } })
    press(1); press(2); press(3)
    expect(shown).toEqual([1, 2, 3])
    await settle()
    expect(sent).toEqual([1, 2, 3])
    expect(shown).toEqual([1, 2, 3, 3])
    expect(notes).toEqual(['saved 3'])
  })
  it('goes back to what was kept when a save fails', async () => {
    const { shown, notes, press } = setUp(async (e, p) => { if (p.at === 2) throw new Error('down'); return { _id: 'e', at: p.at } })
    press(1); press(2); press(3)
    await settle()
    expect(shown.at(-1)).toBe(1)
    expect(notes).toHaveLength(1)
    expect(notes[0]).toMatch(/couldn’t be saved/)
  })
  it('does one of each named job at a time', async () => {
    const { line } = setUp(), done = []
    line.add('a', async () => { done.push('a') }, () => {})
    line.add('a', async () => { done.push('again') }, () => {})
    await settle()
    expect(done).toEqual(['a'])
  })
})
