import { describe, it, expect, vi } from 'vitest'
import { listOptions, realmSearchOptions, realmOrder, pageOptions, realmOfPath, realmPagePath, score, norm } from '../searchOptions'

const titles = [
  { _id: 'a1', _realm: 'anime', anilistId: 1001, title: "Frieren: Beyond Journey's End", status: 'Watching', episodes: { current: 3, total: 28 } },
  { _id: 'm1', _realm: 'manga', anilistId: 5001, title: 'Berserk', status: 'Reading', chapters: { current: 120 } },
  { _id: 'd1', _realm: 'drama', tmdbId: 70005, title: 'Signal', status: 'Completed' },
]

describe('searchOptions', () => {
  it('finds list titles across the realms, forgiving case and typos', () => {
    const navigate = vi.fn()
    const hits = listOptions('frieren', titles, navigate)
    expect(hits).toHaveLength(1)
    expect(hits[0]).toMatchObject({ kind: 'title', title: titles[0].title, tag: 'Anime' })
    expect(hits[0].sub).toBe('Alfheim · Watching · eps 3/28')
    hits[0].run()
    expect(navigate).toHaveBeenCalledWith('/alfheim?page=Info&id=1001')

    expect(listOptions('bersrek', titles, navigate)[0]?.title).toBe('Berserk')
    expect(listOptions('', titles, navigate)).toEqual([])
    expect(listOptions('zzzz qqq', titles, navigate)).toEqual([])
  })

  it('searches the realm you are in with its own runner, the others by URL', () => {
    const navigate = vi.fn()
    const runHere = vi.fn()
    const opts = realmSearchOptions('  one piece ', realmOrder('manga'), navigate, { here: 'manga', runHere })
    expect(opts.map(o => o.key)).toEqual(['s-manga', 's-anime', 's-drama', 's-screen'])
    expect(opts[0].title).toBe('Search Valhalla for “one piece”')
    opts[0].run()
    expect(runHere).toHaveBeenCalledWith('one piece')
    expect(navigate).not.toHaveBeenCalled()
    opts[2].run()
    expect(navigate).toHaveBeenCalledWith('/midgard?page=Search&q=one%20piece')
    expect(realmSearchOptions('   ', ['anime'], navigate)).toEqual([])
  })

  it('ranks pages, the current realm first on ties', () => {
    const navigate = vi.fn()
    const pages = pageOptions('archive', navigate, { here: 'drama' })
    expect(pages[0].title).toBe('Midgard Archive')
    expect(pages.map(p => p.title)).toContain('Alfheim Archive')
    const only = pageOptions('', navigate, { only: [realmPagePath('anime', 'Archive'), '/oracle', '/nope'] })
    expect(only.map(p => p.title)).toEqual(['Alfheim Archive', 'Oracle'])
    only[1].run()
    expect(navigate).toHaveBeenCalledWith('/oracle')
  })

  it('knows the realm of a path and scores labels', () => {
    expect(realmOfPath('/valhalla')).toBe('manga')
    expect(realmOfPath('/profile')).toBeUndefined()
    expect(realmOrder()).toEqual(['anime', 'manga', 'drama', 'screen'])
    expect(score('My List', norm('my list'))).toBe(5)
    expect(score('Account settings', 'sett')).toBe(3)
    expect(score('Chronicle', 'zzz')).toBe(0)
  })
})

describe('pageOptions strict', () => {
  it('ignores mid-word keyword matches', () => {
    const navigate = () => {}
    expect(pageOptions('ber', navigate).map(p => p.title)).toContain('Analytics')
    expect(pageOptions('ber', navigate, { strict: true })).toEqual([])
    expect(pageOptions('hist', navigate, { strict: true }).map(p => p.title)).toEqual(['Chronicle'])
    expect(pageOptions('stats', navigate, { strict: true }).map(p => p.title)).toEqual(['Analytics'])
  })
})
