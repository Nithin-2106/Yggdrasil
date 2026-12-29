import { describe, it, expect } from 'vitest'
import { franchiseKey, franchiseKeys, pickExplore, recallExplore, scoreWeight } from '../explorePick'

const EXPLORE_COUNT = 4 // drawn in these tests
// Deterministic "random" numbers
function seeded(seed = 1) {
  let s = seed
  return () => {
    s = (s * 16807) % 2147483647
    return (s - 1) / 2147483646
  }
}

const item = (id, title, score = 70) => ({ id, title, score })
const opts = extra => ({ count: EXPLORE_COUNT, keysOf: i => franchiseKeys(i.title), weightOf: i => scoreWeight(i.score), rng: seeded(7), ...extra })

describe('franchiseKey', () => {
  it('folds seasons, parts and sequel numbers into one series', () => {
    const base = franchiseKey('That Time I Got Reincarnated as a Slime')
    expect(base).toBe('that time i got reincarnated as a slime')
    expect(franchiseKey('That Time I Got Reincarnated as a Slime Season 3')).toBe(base)
    expect(franchiseKey('Tensei shitara Slime Datta Ken 3rd Season')).toBe('tensei shitara slime datta ken')
    expect(franchiseKey('Attack on Titan: The Final Season Part 2')).toBe('attack on titan')
    expect(franchiseKey('Mob Psycho 100 II')).toBe(franchiseKey('Mob Psycho 100'))
    expect(franchiseKey('Haikyu!! 2')).toBe('haikyu')
    expect(franchiseKey('Kaguya-sama: Love is War -Ultra Romantic-')).toBe('kaguya sama')
    expect(franchiseKey('Demon Slayer: Kimetsu no Yaiba the Movie: Mugen Train')).toBe('demon slayer')
  })
  it('keeps distinct series apart and drops titles too short to compare', () => {
    expect(franchiseKey('Re:Zero kara Hajimeru Isekai Seikatsu')).not.toBe(franchiseKey('Re:Creators'))
    expect(franchiseKey('86')).toBe('')
    expect(franchiseKeys('Solo Leveling', 'Ore dake Level Up na Ken', '')).toHaveLength(2)
  })
})

describe('pickExplore', () => {
  const pool = Array.from({ length: 40 }, (_, i) => item(i + 1, `Series ${String.fromCharCode(65 + (i % 26))}${String.fromCharCode(65 + Math.floor(i / 26))} story`))

  it('draws distinct titles', () => {
    const { items } = pickExplore(pool, opts())
    expect(items).toHaveLength(EXPLORE_COUNT)
    expect(new Set(items.map(i => i.id)).size).toBe(EXPLORE_COUNT)
  })

  it('leaves out titles in the list and sequels of them', () => {
    const p = [
      item(1, 'That Time I Got Reincarnated as a Slime'),
      item(2, 'That Time I Got Reincarnated as a Slime Season 3'),
      ...pool.slice(0, 20).map(i => ({ ...i, id: i.id + 100 })),
    ]
    const { items } = pickExplore(p, opts({ exclude: new Set([101]), avoidKeys: new Set([franchiseKey('That Time I Got Reincarnated as a Slime')]) }))
    const ids = items.map(i => i.id)
    expect(ids).not.toContain(101)
    expect(ids).not.toContain(1)
    expect(ids).not.toContain(2)
  })

  it('never shows two entries of one franchise when it can avoid it', () => {
    const p = [
      item(1, 'Attack on Titan'), item(2, 'Attack on Titan Season 2'), item(3, 'Attack on Titan: The Final Season'),
      ...pool.slice(0, 10),
    ]
    for (let seed = 1; seed < 30; seed++) {
      const { items } = pickExplore(p, opts({ rng: seeded(seed) }))
      expect(items.filter(i => i.id <= 3 && i.title.startsWith('Attack')).length).toBeLessThanOrEqual(1)
    }
  })

  it('does not repeat titles on refresh until the pool is used up', () => {
    let seen = new Set()
    let current = []
    const shown = new Set()
    for (let round = 0; round < 8; round++) {
      const res = pickExplore(pool, opts({ seen, current, rng: seeded(round + 3) }))
      res.items.forEach(i => { expect(shown.has(i.id)).toBe(false); shown.add(i.id) })
      seen = res.seen
      current = res.items.map(i => i.id)
    }
    expect(shown.size).toBe(8 * EXPLORE_COUNT)
    // Once all have been shown a new cycle starts, without repeating the last ones
    seen = new Set(pool.map(i => i.id))
    const next = pickExplore(pool, opts({ seen, current, rng: seeded(99) }))
    expect(next.items).toHaveLength(EXPLORE_COUNT)
    next.items.forEach(i => expect(current).not.toContain(i.id))
    expect(next.seen.size).toBe(EXPLORE_COUNT)
  })

  it('copes with a small pool and an empty one', () => {
    const small = pool.slice(0, EXPLORE_COUNT)
    const res = pickExplore(small, opts({ exclude: new Set([1, 2]) }))
    // That is all there is: the titles in the list come last, but still come
    expect(res.items).toHaveLength(EXPLORE_COUNT)
    expect(res.items.slice(0, 2).map(i => i.id).sort()).toEqual([3, 4])
    expect(pickExplore([], opts()).items).toEqual([])
    expect(pickExplore(null, opts()).items).toEqual([])
  })

  it('ignores duplicates and broken entries in the pool', () => {
    const res = pickExplore([item(1, 'Alpha one'), item(1, 'Alpha one'), null, { title: 'no id' }, item(2, 'Beta two')], opts())
    expect(res.items.map(i => i.id).sort()).toEqual([1, 2])
  })
})

describe('recallExplore', () => {
  const pool = [item(1, 'A title'), item(2, 'B title'), item(3, 'C title')]
  it('brings back a remembered draw while its titles are in the pool', () => {
    const r = recallExplore({ ids: [2, 1], seen: [1, 2, 9] }, pool)
    expect(r.items.map(i => i.id)).toEqual([2, 1])
    expect([...r.seen].sort()).toEqual([1, 2])
  })
  it('draws afresh when the pool changed or the draw was bigger', () => {
    expect(recallExplore({ ids: [1, 7] }, pool)).toBeNull()
    expect(recallExplore({ ids: Array.from({ length: 17 }, (_, i) => i) }, pool)).toBeNull()
    expect(recallExplore(null, pool)).toBeNull()
  })
  it('keeps the draw as it was when nothing in it joined the list', () => {
    const r = recallExplore({ ids: [2, 1], seen: [1, 2] }, pool, EXPLORE_COUNT, opts({ exclude: new Set([3]) }))
    expect(r.items.map(i => i.id)).toEqual([2, 1])
  })
  it('swaps out, in place, a title added to the list since', () => {
    const big = [item(1, 'Alpha one'), item(2, 'Bravo two'), item(3, 'Charlie three'), item(4, 'Delta four'), item(5, 'Echo five')]
    const r = recallExplore({ ids: [1, 2, 3], seen: [1, 2, 3] }, big, EXPLORE_COUNT, opts({ exclude: new Set([2]) }))
    const ids = r.items.map(i => i.id)
    expect(ids).toHaveLength(3)
    expect(ids[0]).toBe(1)
    expect(ids[2]).toBe(3)
    expect([4, 5]).toContain(ids[1])
    expect(r.seen.has(ids[1])).toBe(true)
  })
  it('swaps out a sequel of something added to the list, without repeating a kept franchise', () => {
    const big = [item(1, 'Alpha one'), item(2, 'Bravo two'), item(3, 'Bravo two Season 2'), item(4, 'Alpha one 2'), item(5, 'Echo five')]
    const r = recallExplore({ ids: [1, 2] }, big, EXPLORE_COUNT, opts({ avoidKeys: new Set(franchiseKeys('Bravo two')) }))
    expect(r.items.map(i => i.id)).toEqual([1, 5])
  })
})
