// Where a horizontal rail's scroll arrows sit: level with the middle of
// its posters, not the middle of the whole row (which also holds the
// titles under the posters and the rail's padding). Each card marks its
// art box with `data-rail-art`; a rail of cards without the mark falls
// back to the first image in it.
import { useLayoutEffect, useState } from 'react'

// The middle of the first poster, in px from the top of the scroller's
// parent (the positioned box the arrows are placed in), or null if the
// rail has no poster to measure yet. Offsets, not on-screen rects, so a
// card lifted on hover doesn't move the arrows.
export function railArtCentre(scroller) {
  const box = scroller?.parentElement
  if (!box) return null
  const art = scroller.querySelector('[data-rail-art]') || scroller.querySelector('img')
  if (!art || !art.offsetHeight) return null
  let top = 0
  let node = art
  while (node && node !== box) {
    top += node.offsetTop
    node = node.offsetParent
  }
  // The parent isn't positioned (not on the offset chain): use the rects
  if (node !== box) {
    top = art.getBoundingClientRect().top - box.getBoundingClientRect().top
  }
  return Math.round(top + art.offsetHeight / 2)
}

// The arrows' `top` for a rail whose scroller is `scrollerRef`: a number
// of px once a poster can be measured, else `fallback` (always, unless `on`). Measured again
// whenever the rail resizes or its cards change.
export function useRailArrowTop(scrollerRef, fallback = '50%', on = true) {
  const [top, setTop] = useState(null)
  useLayoutEffect(() => {
    const el = scrollerRef.current
    if (!el || !on) return undefined
    const measure = () => {
      const next = railArtCentre(el)
      setTop(prev => (prev === next ? prev : next))
    }
    measure()
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(measure) : null
    ro?.observe(el)
    const mo = typeof MutationObserver !== 'undefined' ? new MutationObserver(measure) : null
    mo?.observe(el, { childList: true })
    window.addEventListener('resize', measure)
    return () => {
      ro?.disconnect()
      mo?.disconnect()
      window.removeEventListener('resize', measure)
    }
  }, [scrollerRef, on])
  return top ?? fallback
}
