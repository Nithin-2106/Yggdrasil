import { useEffect, useRef, useState } from 'react'

/**
 * True once the element has come within `margin` of the viewport (and stays
 * true), so sections below the fold only fetch when the user gets near them.
 * Without IntersectionObserver it is true at once.
 */
export function useInView(margin = '300px') {
  const ref = useRef(null)
  const [seen, setSeen] = useState(() => typeof IntersectionObserver === 'undefined')
  useEffect(() => {
    if (seen) return undefined
    const el = ref.current
    if (!el) return undefined
    const io = new IntersectionObserver(entries => {
      if (entries.some(e => e.isIntersecting)) { setSeen(true); io.disconnect() }
    }, { rootMargin: margin })
    io.observe(el)
    return () => io.disconnect()
  }, [seen, margin])
  return [ref, seen]
}

/** prefers-reduced-motion, read once per call (for scroll behaviour). */
export function reducedMotion() {
  return typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
}
