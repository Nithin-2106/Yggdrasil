import { describe, it, expect } from 'vitest'
import { buildEpisodes } from '../extrasUtil'

describe('buildEpisodes', () => {
  it('joins the schedule with streaming episodes and says what is out', () => {
    const now = 2_000_000_000_000
    const { rows } = buildEpisodes({
      now,
      schedule: [{ episode: 1, airingAt: now / 1000 - 100 }, { episode: 2, airingAt: now / 1000 + 100 }, { episode: 3, airingAt: now / 1000 + 200 }],
      streaming: [{ title: 'Episode 1 - Start', url: 'https://site.example/1', thumbnail: 'javascript:alert(1)', site: 'Site' }],
    })
    expect(rows.map(r => r.episode)).toEqual([1, 2, 3])
    expect(rows[0]).toMatchObject({ title: 'Start', url: 'https://site.example/1', thumbnail: null, aired: true })
    expect(rows.map(r => r.aired)).toEqual([true, false, false])
  })
  it('leaves out streaming episodes numbered on from an earlier season', () => {
    const streaming = [{ title: 'Episode 12 - Old' }, { title: 'Episode 13 - New' }]
    expect(buildEpisodes({ streaming, total: 12 }).rows).toEqual([])
    expect(buildEpisodes({ streaming, total: null }).rows.map(r => r.episode)).toEqual([12, 13])
  })
})
