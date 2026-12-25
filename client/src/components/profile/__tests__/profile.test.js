import { describe, it, expect } from 'vitest'
import { parseDescription, internalPath, tidyDescription } from '../anilistText'
import { characterFacts, personFacts } from '../anilistFacts'
import { joinPages } from '../useProfile'
import { buildCredits, byYearDesc, knownFor, partIn } from '../../../pages/TmdbRealm/personCredits'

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

describe('personCredits', () => {
  const person = { combined_credits: {
    cast: [
      { id: 1, media_type: 'tv', character: 'Gi-hun', episode_count: 9, first_air_date: '2021-09-17', poster_path: '/a', vote_count: 900 },
      { id: 1, media_type: 'movie', character: '', release_date: '2013-02-21', poster_path: '/b', vote_count: 5000 },
      { id: 2, media_type: 'tv', character: 'Self', genre_ids: [10767], poster_path: '/c', vote_count: 9999 },
      { id: 3, media_type: 'movie', adult: true },
    ],
    crew: [{ id: 1, media_type: 'tv', job: 'Producer', episode_count: 1, first_air_date: '2021-09-17' }],
  } }
  it('makes one row per title and keeps a series and a film with the same number apart', () => {
    const rows = buildCredits(person)
    expect(rows.map(r => r.key)).toEqual(['tv:1', 'movie:1', 'tv:2'])
    expect(partIn(rows[0])).toBe('as Gi-hun, Producer · 9 eps')
    expect(partIn(rows[1])).toBe('Credit')
    expect(buildCredits(null)).toEqual([])
  })
  it('orders by year with undated titles first, and leaves talk shows out of Known for', () => {
    const rows = buildCredits(person)
    expect(knownFor(rows).map(r => r.key)).toEqual(['movie:1', 'tv:1'])
    expect(rows.sort(byYearDesc).map(r => r.key)).toEqual(['tv:2', 'tv:1', 'movie:1'])
  })
})
