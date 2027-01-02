// Scroll position per history entry, so Back returns to where you were.
// New pages start at the top; a Back/Forward (POP) to an entry we've seen
// restores its position, waiting for the page's content to grow tall enough
// (lists load after mount) and giving up as soon as the user scrolls.
import { useEffect, useLayoutEffect, useRef } from 'react'
import { useLocation, useNavigationType } from 'react-router-dom'

const positions = new Map() // location.key -> scrollY
const MAX_WAIT  = 4000      // ms to wait for content before settling
let restoring   = false
let jumped      = false     // the next scroll event is a restored position

/** Whether the scroll event being handled is a page put back where it was. */
export const justRestored = () => { const was = jumped; jumped = false; return was }

/** Whether you were further down a page when you left this history entry. */
export const wasBelow = key => positions.get(key) > 0

export function useScrollMemory(pageKey) {
  const { key } = useLocation()
  const navType = useNavigationType()
  // Arriving from outside the realm counts as a new page; a reload doesn't
  const prevPage = useRef(navType === 'PUSH' ? null : pageKey)

  // The browser's own restoration fights ours on SPA history entries
  useEffect(() => {
    const h = window.history
    if (!('scrollRestoration' in h)) return
    const prev = h.scrollRestoration
    h.scrollRestoration = 'manual'
    return () => { h.scrollRestoration = prev }
  }, [])

  // Record this entry's position (at most once per frame). It is also taken
  // right away, so an entry swapped in by a replace (a filter change) keeps
  // the position even if the page isn't scrolled again.
  useEffect(() => {
    if (!restoring) positions.set(key, window.scrollY)
    let frame = 0
    const save = () => {
      if (frame) return
      frame = requestAnimationFrame(() => {
        frame = 0
        if (!restoring) positions.set(key, window.scrollY)
      })
    }
    window.addEventListener('scroll', save, { passive: true })
    return () => { window.removeEventListener('scroll', save); cancelAnimationFrame(frame) }
  }, [key])

  useLayoutEffect(() => {
    const pageChanged = prevPage.current !== pageKey
    prevPage.current = pageKey
    const target = navType === 'POP' ? positions.get(key) : undefined

    if (target == null) {
      if (pageChanged) window.scrollTo({ top: 0, behavior: 'instant' })
      return
    }

    restoring = true
    let frame = 0
    let done  = false
    const started = performance.now()
    const inputs = ['wheel', 'touchstart', 'keydown', 'pointerdown']
    const stop = () => {
      if (done) return
      done = true
      restoring = false
      cancelAnimationFrame(frame)
      inputs.forEach(t => window.removeEventListener(t, stop))
    }
    const tick = () => {
      if (done) return
      const max = document.documentElement.scrollHeight - window.innerHeight
      if (max >= target || performance.now() - started > MAX_WAIT) {
        const from = window.scrollY
        window.scrollTo({ top: Math.min(target, Math.max(0, max)), behavior: 'instant' })
        jumped = window.scrollY !== from
        stop()
        positions.set(key, window.scrollY)
        return
      }
      frame = requestAnimationFrame(tick)
    }
    inputs.forEach(t => window.addEventListener(t, stop, { passive: true }))
    tick()
    return stop
  }, [key, navType, pageKey])
}
