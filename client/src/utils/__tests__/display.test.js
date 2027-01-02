import { describe, it, expect } from 'vitest'
import { relativeTime, ratingLabel, storedAnilistPosterProps, tmdbPosterProps, anilistPosterProps } from '../display'

const NOW = new Date('2026-12-19T12:00:00Z').getTime()

describe('relativeTime', () => {
  it('describes recent and future dates', () => {
    expect(relativeTime(new Date(NOW - 20 * 1000), NOW)).toBe('just now')
    expect(relativeTime(new Date(NOW - 3 * 86400 * 1000), NOW)).toMatch(/3 days ago/)
    expect(relativeTime(new Date(NOW + 2 * 7 * 86400 * 1000), NOW)).toMatch(/2 weeks/)
    // 27 hours ago, but two midnights
    expect(relativeTime(new Date(2026, 11, 31, 22), new Date(2027, 0, 2, 1).getTime())).toBe('2 days ago')
    expect(relativeTime(new Date(NOW - 23.8 * 3600 * 1000), NOW)).toBe('23 hours ago')
    expect(relativeTime(null, NOW)).toBe('')
    expect(relativeTime('not a date', NOW)).toBe('')
  })
})

describe('ratingLabel', () => {
  it('uses one scale for every realm', () => {
    expect([9.5, 8, 7.5, 5, 3, null].map(ratingLabel)).toEqual(['Masterpiece', 'Great', 'Good', 'Fine', 'Poor', ''])
  })
})

describe('poster srcsets', () => {
  it('offers smaller AniList files for stored covers', () => {
    const url = 'https://s4.anilist.co/file/anilistcdn/media/anime/cover/large/bx1-abc.jpg'
    const p = storedAnilistPosterProps(url)
    expect(p.src).toContain('/cover/medium/')
    expect(p.srcSet).toContain('/cover/small/bx1-abc.jpg 100w')
    expect(p.srcSet).toContain(`${url} 460w`)
    expect(storedAnilistPosterProps('https://example.com/a.png')).toEqual({ src: 'https://example.com/a.png' })
  })

  it('builds TMDB sizes from a path or a full URL', () => {
    expect(tmdbPosterProps('/x.jpg').srcSet).toContain('w500/x.jpg 500w')
    expect(tmdbPosterProps('https://image.tmdb.org/t/p/w500/x.jpg').src).toBe('https://image.tmdb.org/t/p/w342/x.jpg')
  })

  it('uses whatever AniList sizes exist', () => {
    expect(anilistPosterProps({ large: 'L', extraLarge: 'XL' }).srcSet).toBe('L 230w, XL 460w')
    expect(anilistPosterProps({ large: 'L' })).toEqual({ src: 'L' })
  })
})
