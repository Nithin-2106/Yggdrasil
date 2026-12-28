import { describe, it, expect } from 'vitest'
import { decide, differences, expect as likely, fromPlan, hours, pace } from '../decide'
import { fromAniList, fromTmdb } from '../../../utils/compare'

const title = (id, extra = {}) => ({
  id: String(id), kind: 'tv', title: `T${id}`, film: false, state: 'finished', genres: ['Drama'], themes: [], makers: [], fans: [], before: null,
  units: 12, unitMinutes: 24, minutes: 288, rough: false, score: 7.5, trusted: true, followers: 20000, years: '2020', format: 'TV series', source: '', country: 'Japan', ...extra,
})
const entry = (id, rating, genres, extra = {}) => ({ _id: `e${id}`, anilistId: id, title: `E${id}`, status: 'Completed', rating, genres, ...extra })
const LIST = [entry(1, 9, ['Drama']), entry(2, 9, ['Drama']), entry(3, 5, ['Sports']), entry(4, 5, ['Sports'])]
const run = (titles, extra = {}) => decide(titles, { realm: 'anime', entries: LIST, ...extra })

describe('choosing between titles', () => {
  it('goes by your own ratings before the public score', () => {
    const { best, personal } = run([title(10, { genres: ['Sports'], score: 7.9 }), title(11, { genres: ['Drama'], score: 7.5 })])
    expect(best.t.id).toBe('11')
    expect(personal).toBe(true)
    expect(best.good.join()).toContain('You score Drama above your average')
  })
  it('counts titles you loved whose fans like it', () => {
    const plain = likely(title(10), LIST, 'anime'), linked = likely(title(10, { fans: ['tv:1', 'tv:2'] }), LIST, 'anime')
    expect(linked.score).toBeGreaterThan(plain.score)
    expect(run([title(10, { fans: ['tv:1'] }), title(11)]).cards[0].good[0]).toBe('People who like E1 (9) like this too')
  })
  it('falls back to the public score without enough ratings', () => {
    const { best, personal } = run([title(10, { score: 8.6 }), title(11, { score: 7 })], { entries: LIST.slice(0, 2) })
    expect(best.t.id).toBe('10')
    expect(personal).toBe(false)
    expect(best.score).toBeNull()
  })
  it('answers to what matters right now', () => {
    const long = title(10, { score: 9, minutes: 6000, units: 250 }), quick = title(11, { score: 7, state: 'running' })
    expect(run([long, quick], { mood: 'short' }).best.t.id).toBe('11')
    expect(run([long, quick], { mood: 'whole' }).best.t.id).toBe('10')
    expect(run([long, quick], { mood: 'crowd' }).best.t.id).toBe('10')
    expect(run([title(12, { genres: ['Drama'] }), title(13, { genres: ['Horror'], score: 6.8 })], { mood: 'new' }).best.t.id).toBe('13')
  })
  it('passes over what you finished, and what isn’t out', () => {
    expect(run([title(1, { score: 9.5 }), title(11, { score: 7 })]).best.t.id).toBe('11')
    expect(run([title(10, { state: 'upcoming', score: 9 }), title(11, { score: 7 })]).best.t.id).toBe('11')
    expect(run([title(1), title(2)]).seen).toBe(true)
  })
  it('warns when it continues something you haven’t finished', () => {
    const sequel = title(10, { before: { id: '50', kind: 'tv', title: 'Part One' } })
    expect(run([sequel, title(11)]).cards[0].bad).toContain('It continues Part One, which you haven’t finished')
    expect(run([title(10, { before: { id: '1', kind: 'tv', title: 'E1' } }), title(11)]).cards[0].missing).toBe(false)
  })
  it('says when another would suit better', () => {
    const { cards, best } = run([title(10, { score: 9, minutes: 3000 }), title(11, { minutes: 240 })])
    expect(best.t.id).toBe('10')
    expect(cards[1].instead).toContain('something shorter (4 h instead of 50 h)')
    expect(best.instead).toBeUndefined()
  })
  it('counts the time from where you stopped', () => {
    const started = entry(10, null, ['Drama'], { status: 'Watching', episodes: { current: 6, total: 12 } })
    expect(run([title(10), title(11)], { entries: [...LIST, started] }).cards[0].left).toBe(144)
  })
  it('puts one you are all caught up with behind', () => {
    const upToDate = entry(10, null, ['Drama'], { status: 'Watching', episodes: { current: 12, total: 12 } })
    const { best, cards } = run([title(10, { score: 8 }), title(11, { score: 7.5 })], { entries: [...LIST, upToDate] })
    expect(best.t.id).toBe('11')
    expect(cards.find(c => c.t.id === '10').bad).toContain('You’re all caught up with it')
  })
  it('counts the seasons before the one you are in', () => {
    const seasons = [{ season_number: 0, episode_count: 9 }, { season_number: 1, episode_count: 6 }, { season_number: 2, episode_count: 6 }]
    const started = entry(10, null, ['Drama'], { status: 'Watching', season: { current: 2 }, episodes: { current: 2, total: 6 } })
    expect(run([title(10, { add: { seasons } }), title(11)], { entries: [...LIST, started] }).cards[0].left).toBe(288 - 8 * 24)
  })
  it('gives no choice for one title, and skips one that failed to load', () => {
    expect(run([title(10)]).best).toBeNull()
    expect(run([title(10), { id: '11', kind: 'tv', error: true }]).cards).toHaveLength(1)
    expect(run([]).cards).toEqual([])
  })
})

describe('the table', () => {
  it('shows what differs, marks one best, and says what is shared', () => {
    const { cards } = run([title(10, { score: 8 }), title(11, { score: 7, genres: ['Drama', 'Comedy'] })])
    const { rows, same } = differences(cards, 'anime')
    const score = rows.find(r => r.key === 'score')
    expect(score.cells.map(c => c.best)).toEqual([true, false])
    expect(rows.some(r => r.key === 'country')).toBe(false)
    expect(same).toEqual(expect.arrayContaining(['Japan', 'finished']))
    expect(rows.find(r => r.key === 'genres').cells[1].tags).toEqual([{ text: 'Drama', shared: true, liked: true }, { text: 'Comedy', shared: false, liked: false }])
  })
  it('writes times plainly', () => {
    expect([hours(45), hours(120), hours(null)]).toEqual(['45 min', '2 h', ''])
    expect(pace(180)).toBe('3 evenings')
    expect([pace(110), pace(600), pace(60 * 35), pace(60 * 90)]).toEqual(['one evening', '10 evenings', '5 weeks', '3 months'])
  })
})

describe('picks from your plans', () => {
  it('puts your favourite genres first and leaves out what is there', () => {
    const plans = [entry(20, null, ['Sports'], { status: 'Plan to Watch' }), entry(21, null, ['Drama'], { status: 'Plan to Watch' }), entry(22, null, ['Drama'], { status: 'Plan to Watch' })]
    const out = fromPlan([...LIST, ...plans], { realm: 'anime', plan: 'Plan to Watch', taken: [{ kind: 'tv', id: '22' }] })
    expect(out.map(i => i.id)).toEqual(['21', '20'])
  })
  it('keeps films and series apart', () => {
    const out = fromPlan([{ tmdbId: 5, tmdbKind: 'movie', status: 'Plan to Watch', title: 'F', genres: [] }], { realm: 'screen', plan: 'Plan to Watch' })
    expect(out[0]).toMatchObject({ kind: 'movie', id: '5' })
  })
})

describe('facts', () => {
  it('reads AniList', () => {
    const t = fromAniList({
      id: 5, type: 'ANIME', format: 'TV', status: 'RELEASING', episodes: 10, duration: 24, averageScore: 81, popularity: 9000, startDate: { year: 2024 }, title: { english: 'X' }, description: 'A <i>tale</i>.<br>(Source: Y)',
      relations: { edges: [{ relationType: 'PREQUEL', node: { id: 3, type: 'ANIME', format: 'OVA', title: {} } }, { relationType: 'PREQUEL', node: { id: 4, type: 'ANIME', format: 'TV', title: { english: 'W' } } }] },
      recommendations: { nodes: [{ rating: 5, mediaRecommendation: { id: 8, type: 'ANIME' } }, { rating: -1, mediaRecommendation: { id: 9, type: 'ANIME' } }] },
    }, 'anime')
    expect(t).toMatchObject({ minutes: 240, state: 'running', years: '2024 – now', score: 8.1, about: 'A tale.', before: { id: '4', title: 'W' }, fans: ['tv:8'] })
  })
  it('reads TMDB series and films', () => {
    const tv = fromTmdb({ id: 1, name: 'S', status: 'Ended', first_air_date: '2010-01-01', last_air_date: '2012-01-01', number_of_episodes: 20, number_of_seasons: 2, episode_run_time: [], last_episode_to_air: { runtime: 50 }, vote_count: 900, vote_average: 8 }, 'tv', 'screen', '2026-01-01')
    expect(tv).toMatchObject({ minutes: 1000, state: 'finished', years: '2010 – 2012', trusted: true })
    const film = fromTmdb({ id: 2, title: 'F', status: 'Post Production', release_date: '2027-01-01', runtime: 0 }, 'movie', 'screen', '2026-01-01')
    expect(film).toMatchObject({ film: true, state: 'upcoming', rough: true })
  })
})
