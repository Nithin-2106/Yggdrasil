import { describe, it, expect } from 'vitest'
import { parseDescription, internalPath, tidyDescription } from '../anilistMarkdown'
import { buildEpisodes } from '../extrasUtil'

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
})

describe('buildEpisodes', () => {
  it('joins the schedule with streaming episodes and marks the next one', () => {
    const now = 2_000_000_000_000
    const { rows } = buildEpisodes({
      now,
      schedule: [{ episode: 1, airingAt: now / 1000 - 100 }, { episode: 2, airingAt: now / 1000 + 100 }, { episode: 3, airingAt: now / 1000 + 200 }],
      streaming: [{ title: 'Episode 1 - Start', url: 'https://site.example/1', thumbnail: 'javascript:alert(1)', site: 'Site' }],
    })
    expect(rows.map(r => r.episode)).toEqual([1, 2, 3])
    expect(rows[0]).toMatchObject({ title: 'Start', url: 'https://site.example/1', thumbnail: null, aired: true })
    expect(rows[1].next).toBe(true)
    expect(rows[2].next).toBe(false)
  })
})
