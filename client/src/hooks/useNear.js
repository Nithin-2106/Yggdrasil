import { useEffect, useState } from 'react'

/** [near, ref]: true for good once the element that has `ref` comes near the screen, so what it shows can wait until then. */
export function useNear(margin = '400px') {
  const [box, ref] = useState(null)
  const [near, setNear] = useState(() => typeof IntersectionObserver === 'undefined')
  useEffect(() => {
    if (near || !box) return undefined
    const io = new IntersectionObserver(seen => { if (seen.some(e => e.isIntersecting)) setNear(true) }, { rootMargin: margin })
    io.observe(box)
    return () => io.disconnect()
  }, [box, near, margin])
  return [near, ref]
}
