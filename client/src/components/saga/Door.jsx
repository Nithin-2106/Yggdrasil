import { useEffect, useRef } from 'react'

// One door at a time, so drawing four of them never holds the page up
let queue = Promise.resolve()

/** The carved door of a realm (`alfheim`…), filling its parent's width. */
export default function Door({ id }) {
  const box = useRef(null)
  useEffect(() => {
    let gone = false
    const [world, frame, awake] = box.current.querySelectorAll('canvas')
    const paint = () => { queue = queue.then(() => import('./paintDoor')).then(({ paintDoor }) => new Promise(done => setTimeout(() => {
      // A door that can't be painted must not hold up the next one
      try { if (!gone) { paintDoor(id, { world, frame, awake }, Math.min(window.devicePixelRatio || 1, 2) * .95); box.current.dataset.ready = 'true' } } finally { done() }
    }, 20))).catch(() => {}) }
    paint()
    frame.addEventListener('contextrestored', paint)
    return () => { gone = true; frame.removeEventListener('contextrestored', paint); for (const c of [world, frame, awake]) c.width = c.height = 0 }
  }, [id])
  return <span ref={box} className="sg-door" aria-hidden="true"><span><canvas /></span><canvas /><canvas /></span>
}
