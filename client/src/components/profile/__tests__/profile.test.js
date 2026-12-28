import { describe, it, expect } from 'vitest'
import { parseDescription, internalPath, tidyDescription } from '../anilistText'
import { characterFacts, personFacts } from '../anilistFacts'
import { joinPages, together } from '../useProfile'
import { firstPage, morePages, readPages } from '../anilistPages'
import { bestKnown, grouped, nextSort, sorted, tally } from '../works'
import { creditWorks } from '../../../pages/TmdbRealm/personCredits'

describe('parseDescription', () => {
  it('splits leading facts, hides spoilers and keeps AniList links in-app', () => {
    const d = '__Height:__ 176cm\n\nHe is _very_ smart. [C.C.](https://anilist.co/character/1111) <script>x</script>\n\n~!Secret __prince__!~'
    const { facts, body } = parseDescription(d)
    expect(facts).toEqual([{ label: 'Height', value: [{ t: 'text', v: '176cm' }] }])
    expect(body.find(t => t.t === 'i')).toBeTruthy()
    expect(body.find(t => t.t === 'link').to).toBe('/alfheim?page=Character&id=1111')
    const spoiler = body.find(t => t.t === 'spoiler')
    expect(spoiler.c.some(t => t.t === 'b')).toBe(true)
    expect(JSON.stringify(body)).not.toContain('<script>')
  })
  it('turns other sites into plain text and drops embeds', () => {
    expect(internalPath('javascript:alert(1)')).toBeNull()
    expect(internalPath('https://example.com/anime/1')).toBeNull()
    expect(tidyDescription('a img220(https://x/y.png) b&amp;c<br>d')).toBe('a  b&c\nd')
  })
  it('keeps an opening line that starts with a bold name in the text', () => {
    const { facts, body } = parseDescription('__Levi Ackerman__ is the captain of the squad.')
    expect(facts).toEqual([])
    expect(JSON.stringify(body)).toContain('is the captain')
    expect(parseDescription('__Age__: 30').facts).toHaveLength(1)
  })
  it('leaves snake_case words alone', () => {
    expect(parseDescription('a snake_case_word').body).toEqual([{ t: 'text', v: 'a snake_case_word' }])
  })
  it('reads links written with a space, a line break or brackets in the address', () => {
    const { body } = parseDescription('[YouTube]( https://youtube.com/@x/) [Wiki](\nhttps://en.wikipedia.org/wiki/X_(singer)) end')
    expect(body.filter(t => t.t === 'link')).toEqual([
      { t: 'link', to: null, c: [{ t: 'text', v: 'YouTube' }] },
      { t: 'link', to: null, c: [{ t: 'text', v: 'Wiki' }] },
    ])
    expect(body.at(-1)).toEqual({ t: 'text', v: ' end' })
  })
  it('drops an opening row of links to other sites, but not one that leads into the app', () => {
    const { body } = parseDescription('[Twitter](https://x.com/a) | [Blog](https://blog.example/b)\n\nBorn in Osaka.')
    expect(body).toEqual([{ t: 'text', v: 'Born in Osaka.' }])
    const kept = parseDescription('[A](https://anilist.co/anime/1) [B](https://anilist.co/anime/2)\nBoth.').body
    expect(kept.filter(t => t.t === 'link')).toHaveLength(2)
  })
  it('opens people in the realm that asks, and drops headings and rules', () => {
    expect(internalPath('https://anilist.co/staff/7', '/valhalla')).toBe('/valhalla?page=Person&id=7')
    expect(tidyDescription('## Life\n---\nBorn')).toBe('Life\n\nBorn')
  })
})

describe('facts', () => {
  it('keeps known facts first and never says one twice', () => {
    const told = [{ label: 'Age', value: 'x' }, { label: 'Height', value: 'y' }]
    expect(characterFacts({ age: '30', gender: null }, told)).toEqual([{ label: 'Age', value: '30' }, told[1]])
    expect(characterFacts({}, told)).toEqual(told)
  })
  it('says how long a person has worked', () => {
    const years = (yearsActive, dateOfDeath) => personFacts({ yearsActive, dateOfDeath })[0]?.value
    expect(years([2003])).toBe('2003 – present')
    expect(years([1970, 1999])).toBe('1970 – 1999')
    expect(years([1970], { year: 1989 })).toBe('1970 – 1989')
    expect(years([])).toBeUndefined()
  })
})

describe('joinPages', () => {
  it('shows a title once, with its roles from both pages', () => {
    const items = [{ id: 1, roles: ['Story'] }, { id: 2, roles: [] }, { id: 1, roles: ['Story', 'Art'] }]
    expect(joinPages(items, i => i.id)).toEqual([{ id: 1, roles: ['Story', 'Art'] }, { id: 2, roles: [] }])
  })
})

describe('AniList pages', () => {
  const ids = edges => edges.map(e => e.id)
  const page = (id, more) => ({ pageInfo: { hasNextPage: more }, edges: [{ id }] })
  it('asks for four pages in one request and says which comes next', () => {
    expect(morePages(p => `media(page: ${p})`, 2)).toBe('more0: media(page: 2)\nmore1: media(page: 3)\nmore2: media(page: 4)\nmore3: media(page: 5)')
    const node = { more0: page(1, true), more1: page(2, true), more2: page(3, true), more3: page(4, true) }
    expect(readPages(node, ids, 2)).toEqual({ items: [1, 2, 3, 4], next: 6 })
    expect(readPages({ ...node, more3: page(4, false) }, ids, 2).next).toBeNull()
    expect(readPages(null, ids, 2)).toEqual({ items: [], next: null })
    expect(firstPage(page(1, true), ids)).toEqual({ items: [1], next: 2 })
    expect(firstPage(undefined, ids)).toEqual({ items: [], next: null })
  })
  it('loads two lists on as one, skipping a finished one', () => {
    const asked = []
    const list = (name, next, loading) => ({ next, loading, failed: false, more: () => asked.push(name) })
    const both = together(list('a', 2, false), list('b', null, false), list('c', 6, true))
    both.more()
    expect(asked).toEqual(['a'])
    expect([both.hasMore, both.loading]).toEqual([true, true])
    expect(together(list('a', null, false)).hasMore).toBe(false)
  })
})

describe('the tables', () => {
  const work = (id, year, over) => ({ key: String(id), id, title: `T${id}`, year, score: null, fame: 0, length: 1, group: 'Series', part: { id }, ...over })
  const works = [work(1, 2010, { score: '8.1', fame: 5 }), work(2, null), work(3, 2020, { score: '7.0', fame: 9 }), work(4, 2020, { fame: 20, group: 'Films' })]
  const list = { 1: { status: 'Completed', rating: 6 }, 3: { status: 'Watching', rating: null } }
  const find = w => list[w.id] || null
  const order = sort => sorted(works, sort, find).map(w => w.id)

  it('are newest first, what is still to come on top and the best known of a year before the rest', () => {
    expect(order(null)).toEqual([2, 4, 3, 1])
    expect(grouped(works).map(([g, rows]) => [g, rows.length])).toEqual([['Series', 3], ['Films', 1]])
  })
  it('sort by a heading, the other way, then newest first again', () => {
    const once = nextSort(null, 'score')
    expect(order(once)).toEqual([1, 3, 4, 2])
    const twice = nextSort(once, 'score')
    expect(twice).toEqual({ key: 'score', dir: 1 })
    expect(nextSort(twice, 'score')).toBeNull()
    expect(nextSort(once, 'title')).toEqual({ key: 'title', dir: 1 })
  })
  it('put yours first by your score, one without a score after those with', () => {
    expect(order({ key: 'mine', dir: -1 }).slice(0, 2)).toEqual([1, 3])
  })
  it('count a title once, even in two tables, and average only what you scored', () => {
    const twice = [...works, work(1, 2010, { key: '1:x', group: 'Crew and music', fame: 5 })]
    expect(tally(twice, find)).toEqual({ titles: 4, from: 2010, to: 2020, mine: 2, average: 6 })
    expect(bestKnown(twice).map(w => w.id)).toEqual([4, 3, 1, 2])
    expect(tally([], find)).toEqual({ titles: 0, from: null, to: null, mine: 0, average: 0 })
  })
})

describe('creditWorks', () => {
  const person = { combined_credits: {
    cast: [
      { id: 1, media_type: 'tv', character: 'Gi-hun', episode_count: 9, first_air_date: '2021-09-17', poster_path: '/a', vote_count: 900, vote_average: 7.84 },
      { id: 1, media_type: 'movie', character: '', release_date: '2013-02-21', poster_path: '/b', vote_count: 3, vote_average: 9 },
      { id: 2, media_type: 'tv', character: 'Self - Guest', genre_ids: [10767], poster_path: '/c', vote_count: 9999 },
      { id: 3, media_type: 'movie', adult: true },
    ],
    crew: [
      { id: 1, media_type: 'tv', job: 'Producer', episode_count: 1, first_air_date: '2021-09-17' },
      { id: 5, media_type: 'movie', job: 'Director', release_date: '2022-08-10', poster_path: '/d', vote_count: 40, vote_average: 7 },
    ],
  } }
  const rows = creditWorks(person, (item, kind) => ({ title: `${kind} ${item.id}`, to: '/x' }), () => ({}))
  const by = key => rows.find(r => r.key === key)
  it('makes one row per title and keeps a series and a film with the same number apart', () => {
    expect(rows.map(r => [r.key, r.group])).toEqual([['tv:1', 'Series'], ['movie:1', 'Films'], ['tv:2', 'Shows and appearances'], ['movie:5', 'Behind the camera']])
    expect(by('tv:1').roles).toEqual([{ name: 'Gi-hun', kind: 'Producer' }])
    expect(by('tv:1').length).toBe(9)
    expect(by('movie:5').roles).toEqual([{ name: 'Director' }])
    expect(by('tv:2').roles[0].name).toBe('As themselves, guest')
    expect(creditWorks(null, () => ({}), () => ({}))).toEqual([])
  })
  it('marks the titles that belong in another realm', () => {
    const marked = creditWorks(person, () => ({}), () => ({}), item => item.id !== 5)
    expect(marked.filter(r => r.foreign).map(r => r.key)).toEqual(['movie:5'])
  })
  it('gives no score on a handful of votes, and leaves talk shows out of what they are known for', () => {
    expect([by('tv:1').score, by('movie:1').score]).toEqual(['7.8', null])
    expect(bestKnown(rows)[0].key).toBe('tv:1')
    expect(by('tv:2').fame).toBe(0)
  })
})
