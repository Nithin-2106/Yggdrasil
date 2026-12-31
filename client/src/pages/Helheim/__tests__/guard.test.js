import { describe, expect, it } from 'vitest'
import { BARRED, BL, mustStayOut, tellsOfBl, tellsOfMinors } from '../guard'

describe('what Helheim never shows', () => {
  it.each([
    'A high school teacher', 'Two high-school friends', 'a schoolgirl', 'A 16-year-old runs away', 'the seventeen year old heir', 'aged 15', 'She is only 17.', 'She has just turned sixteen',
    'an underage girl', 'An under-age affair', 'a teenager', 'teen love', 'with a minor.', 'corruption of minors', 'lolita', 'A student and her tutor', 'a coming-of-age story', 'a young girl', 'junior high', 'a girls’ school', 'child prostitution', 'adolescence',
    '女子高生', '未成年の恋', '여고생', '고등학교',
  ])('stays out: %s', text => expect(tellsOfMinors(text)).toBe(true))

  it.each([
    'A university student rents a room', 'Two college students', 'a 27-year-old widow', 'a minor official', 'with a minor role in it', 'only 12 days left', 'a young woman', 'a 100-year-old inn', 'Seventeen rooms', 'an old school friend', 'canteen',
  ])('may stay: %s', text => expect(tellsOfMinors(text)).toBe(false))

  it.each(['a boys’ love story', 'Boys Love', 'yaoi', 'a BL drama', 'a gay couple', 'ボーイズラブ'])('boys’ love stays out: %s', text => expect(tellsOfBl(text)).toBe(true))
  it.each(['a lesbian couple', 'able', 'Gaya', 'two men and a widow'])('is not boys’ love: %s', text => expect(tellsOfBl(text)).toBe(false))

  it('reads the keywords, and leaves out what says nothing', () => {
    const film = { title: 'Lantern', overview: 'A widow keeps an inn.' }
    expect(mustStayOut(film)).toBe(false)
    expect(mustStayOut({ ...film, overview: ' ' })).toBe(true)
    expect(mustStayOut({ ...film, keywords: { results: [{ id: BARRED[0], name: 'x' }] } })).toBe(true)
    expect(mustStayOut({ ...film, keywords: { results: [{ id: BL[0], name: 'x' }] } })).toBe(true)
    expect(mustStayOut({ ...film, keywords: { keywords: [{ id: 1, name: 'teenage love' }] } })).toBe(true)
  })
})
