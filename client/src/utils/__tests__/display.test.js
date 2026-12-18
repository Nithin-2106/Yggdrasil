import { describe, it, expect } from 'vitest'
import { relativeTime, ratingColor, ratingLabel, storedAnilistPosterProps, tmdbPosterProps, anilistPosterProps } from '../display'

const NOW = new Date('2026-12-19T12:00:00Z').getTime()

describe('relativeTime', () => {
  it('describes recent and future dates', () => {
    expect(relativeTime(new Date(NOW - 20 * 1000), NOW)).toBe('just now')
    expect(relativeTime(new Date(NOW - 3 * 86400 * 1000), NOW)).toMatch(/3 days ago/)
    expect(relativeTime(new Date(NOW + 2 * 7 * 86400 * 1000), NOW)).toMatch(/2 weeks/)
    expect(relativeTime(null, NOW)).toBe('')
    expect(relativeTime('not a date', NOW)).toBe('')
  })
})

describe('ratingColor', () => {
  it('uses one scale for every realm', () => {
    expect(ratingColor(9.5)).toBe('#F3C969')
    expect(ratingColor(8)).toBe('#6EE7A8')
    expect(ratingColor(7.5)).toBe('#7CC4FF')
    expect(ratingColor(3)).toBe('#FF8A8A')
    expect(ratingColor(null)).toBeNull()
    expect(ratingLabel(9)).toBe('Masterpiece')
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
