// client/src/pages/Valhalla/browse/useBrowseScroll.js
import { useState, useEffect, useRef } from 'react'
import { useLocation, useNavigationType } from 'react-router-dom'
import { readSaved, saveScroll } from './browseStore'

export function useBrowseScroll(view, headingRef) {
  const location = useLocation()
  const navType  = useNavigationType()
  // ── Scroll: remembered per history entry (so a reload comes back to the
  // same spot), and the Back to top button once far down ──
  const [farDown, setFarDown] = useState(false)
  useEffect(() => {
    let timer = 0
    const onScroll = () => {
      setFarDown(window.scrollY > 1400)
      if (!timer) timer = setTimeout(() => { timer = 0; saveScroll(location.key, window.scrollY) }, 300)
    }
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => { window.removeEventListener('scroll', onScroll); clearTimeout(timer) }
  }, [location.key])

  const restoredOnce = useRef(false)
  const restoredView = !!view.restored
  useEffect(() => {
    if (restoredOnce.current) return
    restoredOnce.current = true
    if (navType !== 'POP' || !restoredView) return
    const y = readSaved().scroll?.[location.key]
    if (!(y > 0)) return
    let r2 = 0
    const r1 = requestAnimationFrame(() => {
      r2 = requestAnimationFrame(() => {
        if (Math.abs(window.scrollY - y) > 4) window.scrollTo({ top: y, behavior: 'instant' })
      })
    })
    return () => { cancelAnimationFrame(r1); cancelAnimationFrame(r2) }
  }, [navType, restoredView, location.key])

  const backToTop = () => {
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    window.scrollTo({ top: 0, behavior: reduce ? 'instant' : 'smooth' })
    headingRef.current?.focus({ preventScroll: true })
  }

  return { farDown, backToTop }
}
