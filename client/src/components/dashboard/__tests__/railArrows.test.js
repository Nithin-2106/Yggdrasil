import { describe, it, expect } from 'vitest'
import { railArtCentre } from '../railArrows'

// A rail as the offset chain sees it: box (positioned) > scroller > card > art
function rail({ cardTop = 14, artTop = 0, artHeight = 236, mark = true, boxIsParent = true } = {}) {
  const box = { getBoundingClientRect: () => ({ top: 100 }) }
  const card = { offsetTop: cardTop, offsetParent: boxIsParent ? box : null }
  const art = {
    offsetTop: artTop, offsetHeight: artHeight, offsetParent: card,
    getBoundingClientRect: () => ({ top: 100 + cardTop + artTop }),
  }
  const scroller = {
    parentElement: box,
    querySelector: sel => (sel === '[data-rail-art]' ? (mark ? art : null) : sel === 'img' ? art : null),
  }
  return scroller
}

describe('railArtCentre', () => {
  it('centres on the marked poster, not the whole card', () => {
    // padding 14 + half of a 236px poster; the title under it doesn't count
    expect(railArtCentre(rail())).toBe(132)
  })

  it('adds offsets inside the card (a poster below a rank row)', () => {
    expect(railArtCentre(rail({ cardTop: 18, artTop: 10, artHeight: 154 }))).toBe(105)
  })

  it('falls back to the first image when no card marks its art', () => {
    expect(railArtCentre(rail({ mark: false }))).toBe(132)
  })

  it('uses the rects when the box is not on the offset chain', () => {
    expect(railArtCentre(rail({ boxIsParent: false }))).toBe(132)
  })

  it('gives null with nothing to measure', () => {
    expect(railArtCentre(rail({ artHeight: 0 }))).toBe(null)
    expect(railArtCentre(null)).toBe(null)
    expect(railArtCentre({ parentElement: {}, querySelector: () => null })).toBe(null)
  })
})
