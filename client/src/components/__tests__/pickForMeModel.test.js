import { describe, it, expect } from 'vitest'
import { matchesRules } from '../../utils/smartLists'
import {
  statusName, statusLabel, statusValue, smartValue, inSource, sourcePool, narrowPool,
  lengthBand, lengthHint, lengthText, topGenres, drawFrom, DEFAULT_SOURCE,
} from '../pickForMeModel'

const e = (id, realm, extra = {}) => ({ _id: id, _realm: realm, title: id, ...extra })
const anime = [
  e('a1', 'anime', { status: 'Watching', episodes: { total: 12 }, genres: ['Action'], customTags: ['cosy'] }),
  e('a2', 'anime', { status: 'Plan to Watch', episodes: { total: 24 }, genres: ['Drama'], rating: 9 }),
  e('a3', 'anime', { status: 'Completed', episodes: { total: 64 }, genres: ['Action', 'Drama'], rating: 8 }),
  e('a4', 'anime', { status: 'On Hold', format: 'Movie', genres: ['Romance'], customTags: ['Cosy'] }),
  e('a5', 'anime', { status: 'Dropped' }),
]
const manga = [
  e('m1', 'manga', { status: 'Reading', chapters: { total: 40 } }),
  e('m2', 'manga', { status: 'Plan to Read', chapters: { total: 150 } }),
  e('m3', 'manga', { status: 'Plan to Read', chapters: { total: 300 }, format: 'Movie' }),
]
const drama = [
  e('d1', 'drama', { status: 'Plan to Watch', episodes: { total: 16 } }),
  e('d2', 'drama', { status: 'Watching', tmdbKind: 'movie' }),
]
const all = [...anime, ...manga, ...drama]

describe('statuses', () => {
  it('uses each realm’s own names', () => {
    expect(statusName('active', 'anime')).toBe('Watching')
    expect(statusName('active', 'manga')).toBe('Reading')
    expect(statusName('plan', 'manga')).toBe('Plan to Read')
    expect(statusName('plan', 'drama')).toBe('Plan to Watch')
    expect(statusName('On Hold', 'drama')).toBe('On Hold')
    expect(statusName('all', 'anime')).toBeNull()
    expect(statusLabel('active', 'manga')).toBe('Reading')
    expect(statusLabel('plan', null)).toBe('Plan to Watch / Read')
    expect(statusLabel('all', 'anime')).toBe('All')
  })
  it('filters by status per realm, All keeps everything', () => {
    expect(sourcePool(all, { source: DEFAULT_SOURCE }).length).toBe(all.length)
    expect(sourcePool(all, { source: statusValue('plan') }).map(x => x._id)).toEqual(['a2', 'm2', 'm3', 'd1'])
    expect(sourcePool(all, { source: statusValue('active') }).map(x => x._id)).toEqual(['a1', 'm1', 'd2'])
    expect(sourcePool(all, { realm: 'manga', source: statusValue('plan') }).map(x => x._id)).toEqual(['m2', 'm3'])
    expect(sourcePool(all, { source: statusValue('Dropped') }).map(x => x._id)).toEqual(['a5'])
  })
})

describe('smart lists', () => {
  const lists = [
    { id: 's1', realm: 'anime', name: 'Great', rules: { minRating: 8 } },
    { id: 's2', realm: 'manga', name: 'Plans', rules: { statuses: ['Plan to Read'], maxLength: 200 } },
  ]
  it('picks exactly what the smart-list tab shows, in its own realm only', () => {
    const tab = anime.filter(x => matchesRules(x, lists[0].rules)).map(x => x._id)
    expect(sourcePool(all, { source: smartValue('s1'), smartLists: lists }).map(x => x._id)).toEqual(tab)
    expect(sourcePool(all, { source: smartValue('s2'), smartLists: lists }).map(x => x._id)).toEqual(['m2'])
  })
  it('a missing smart list matches nothing', () => {
    expect(inSource(anime[0], smartValue('gone'), lists)).toBe(false)
  })
})

describe('length', () => {
  it('bands by the realm’s units, films are short (not in manga)', () => {
    expect(lengthBand(anime[0], 'anime')).toBe('short')
    expect(lengthBand(anime[1], 'anime')).toBe('medium')
    expect(lengthBand(anime[2], 'anime')).toBe('long')
    expect(lengthBand(anime[3], 'anime')).toBe('short')
    expect(lengthBand(anime[4], 'anime')).toBeNull()
    expect(lengthBand(manga[1], 'manga')).toBe('medium')
    expect(lengthBand(manga[2], 'manga')).toBe('long')
    expect(lengthBand(drama[0], 'drama')).toBe('medium')
    expect(lengthBand(drama[1], 'drama')).toBe('short')
  })
  it('describes each band in the realm’s units', () => {
    expect(lengthHint('any', 'anime')).toBe('')
    expect(lengthHint('short', 'anime')).toBe('up to 13 eps or a film')
    expect(lengthHint('medium', 'anime')).toBe('14–26 eps')
    expect(lengthHint('long', 'anime')).toBe('27+ eps')
    expect(lengthHint('short', 'manga')).toBe('up to 50 ch')
    expect(lengthHint('long', 'manga')).toBe('201+ ch')
    expect(lengthHint('medium', 'drama')).toBe('13–24 eps')
    expect(lengthHint('short', null)).toContain('Manga up to 50 ch')
  })
  it('reads a length', () => {
    expect(lengthText(anime[1], 'anime')).toBe('24 eps')
    expect(lengthText(manga[0], 'manga')).toBe('40 ch')
    expect(lengthText(drama[1], 'drama')).toBe('Film')
    expect(lengthText(anime[4], 'anime')).toBe('')
  })
})

describe('narrowing and drawing', () => {
  it('narrows by length, any of the moods and genre', () => {
    expect(narrowPool(anime, { length: 'short' }).map(x => x._id)).toEqual(['a1', 'a4'])
    expect(narrowPool(anime, { moods: ['cosy'] }).map(x => x._id)).toEqual(['a1', 'a4'])
    expect(narrowPool(anime, { genre: 'Drama' }).map(x => x._id)).toEqual(['a2', 'a3'])
    expect(narrowPool(anime, { length: 'long', genre: 'Action' }).map(x => x._id)).toEqual(['a3'])
    expect(narrowPool(anime, {}).length).toBe(anime.length)
  })
  it('lists genres by use', () => {
    expect(topGenres(anime)).toEqual(['Action', 'Drama', 'Romance'])
  })
  it('never draws the same title twice in a row when there is another', () => {
    for (const r of [0, 0.3, 0.6, 0.999]) expect(drawFrom(anime, 'a1', () => r)._id).not.toBe('a1')
    expect(drawFrom([anime[0]], 'a1', () => 0.5)._id).toBe('a1')
    expect(drawFrom([], 'a1')).toBeNull()
    expect(drawFrom(anime, null, () => 0.999)._id).toBe('a5')
  })
})
