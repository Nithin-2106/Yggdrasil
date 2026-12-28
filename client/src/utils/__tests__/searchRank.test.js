import { describe, it, expect } from 'vitest'
import { fold, matchScore, matchesQuery, rankResults, queryVariants } from '../searchRank'

describe('searchRank', () => {
  it('folds accents, punctuation and ordinals', () => {
    expect(fold('Pokémon')).toBe('pokemon')
    expect(fold('Re:Zero 2nd Season & More')).toBe('re zero 2 season and more')
    expect(fold('Steins;Gate')).toBe('steins gate')
  })

  it('keeps Japanese and Korean text whole', () => {
    expect(fold('ガンダム')).toBe('ガンダム')
    expect(fold('ドラゴンボール 超')).toBe('ドラゴンボール 超')
    expect(fold('나의 아저씨')).toBe('나의 아저씨')
    expect(matchScore('カンタム', ['ガンダム'])).toBeLessThan(1000)
  })

  it('scores exact, prefix, word-order, initials and typos', () => {
    expect(matchScore('naruto', ['Naruto'])).toBe(1000)
    expect(matchScore('steinsgate', ['Steins;Gate'])).toBeGreaterThan(900)
    expect(matchScore('frieren', ['Frieren: Beyond Journey’s End'])).toBeGreaterThan(800)
    expect(matchScore('kimetsu yaiba', ['Demon Slayer: Kimetsu no Yaiba'])).toBeGreaterThan(700)
    expect(matchScore('aot', ['Attack on Titan'])).toBeGreaterThanOrEqual(600)
    expect(matchScore('freiren', ['Frieren'])).toBeGreaterThan(400)
    expect(matchScore('one piece', ['One Punch Man'])).toBeLessThan(440)
  })

  it('small words alone don’t make a match', () => {
    expect(matchesQuery('the witcher', ['The Last of Us'])).toBe(false)
    expect(matchesQuery('the witchr', ['The Witcher'])).toBe(true)
    expect(matchesQuery('no game no life', ['Noragami'])).toBe(false)
    expect(matchesQuery('the', ['The Last of Us'])).toBe(true)
  })

  it('filters locally', () => {
    expect(matchesQuery('titan attack', ['Attack on Titan'])).toBe(true)
    expect(matchesQuery('xyz', ['Attack on Titan'])).toBe(false)
    expect(matchesQuery('', ['Anything'])).toBe(true)
  })

  it('puts the exact title before more popular partial matches', () => {
    const items = [
      { n: 'Boruto: Naruto Next Generations', p: 900 },
      { n: 'Naruto Shippuden', p: 800 },
      { n: 'Naruto', p: 700 },
      { n: 'Road of Naruto', p: 20 },
    ]
    const out = rankResults('naruto', items, { titles: i => [i.n], popularity: i => i.p }).map(i => i.n)
    expect(out[0]).toBe('Naruto')
    expect(out.indexOf('Naruto Shippuden')).toBeLessThan(out.indexOf('Boruto: Naruto Next Generations'))
  })

  it('keeps the service order when nothing matches by title', () => {
    const items = [{ n: 'Guardian: The Lonely and Great God', p: 10 }, { n: 'Something else', p: 5 }]
    expect(rankResults('goblin', items, { titles: i => [i.n], popularity: i => i.p })[0].n).toBe('Guardian: The Lonely and Great God')
  })

  it('builds looser retry queries', () => {
    expect(queryVariants('Attack on Titan: Season 2!')).toContain('attack titan')
    expect(queryVariants('naruto')).toEqual([])
  })
})
