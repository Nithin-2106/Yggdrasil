import { useEffect, useRef, useState } from 'react'

const prefersReducedMotion = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

/**
 * One of the drawn places (see places.js), filling its positioned parent.
 * The drawing code loads by itself; until then, and without it, the page's
 * own dark background shows. A `[data-ground]` element beside it marks where
 * the ground is.
 */
export default function Scene({ place }) {
  const ref = useRef(null)
  const [ready, setReady] = useState(false)
  useEffect(() => {
    let stop = null, gone = false
    const cv = ref.current
    const ground = () => {
      const el = cv.parentElement?.querySelector('[data-ground]')
      return el ? el.getBoundingClientRect().bottom - cv.getBoundingClientRect().top : 0
    }
    // The middle of what stands in the scene, so the drawing is centred on it
    const mid = () => {
      const el = cv.parentElement?.parentElement?.querySelector('[data-mid]'), box = el?.getBoundingClientRect()
      return box ? box.left + box.width / 2 - cv.getBoundingClientRect().left : 0
    }
    import('./engine').then(({ createScene }) => {
      if (gone) return
      stop = createScene(cv, place, { still: prefersReducedMotion(), ground, mid })
      setReady(true)
    }).catch(() => {})
    return () => { gone = true; stop?.() }
  }, [place])
  return <canvas ref={ref} className="sg-scene" data-ready={ready} aria-hidden="true" />
}
