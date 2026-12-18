// State for "Pick one for me" (PickOne.jsx renders it): a random entry,
// never the same one twice in a row, after a short shuffle unless the user
// prefers reduced motion.
import { useEffect, useRef, useState } from 'react'

const SHUFFLE_STEPS = 7
const SHUFFLE_MS = 70

const randomOther = (pool, notId) => {
  const others = pool.filter(d => d._id !== notId)
  const from = others.length ? others : pool
  return from[Math.floor(Math.random() * from.length)]
}

const reducedMotion = () =>
  typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

/**
 * State for the picker. `pool` is the Plan to Watch entries.
 * Returns { picked, shuffling, pickNext(), close() }.
 */
export function usePickOne(pool) {
  const [pickedId, setPickedId] = useState(null)
  const [shownId, setShownId] = useState(null) // what the card shows (cycles while shuffling)
  const [shuffling, setShuffling] = useState(false)
  const timer = useRef(0)
  const lastPick = useRef(null) // survives closing, so a reopen won't repeat it
  useEffect(() => () => clearTimeout(timer.current), [])

  const pickNext = () => {
    if (pool.length < 2) return
    clearTimeout(timer.current)
    const target = randomOther(pool, lastPick.current)
    lastPick.current = target._id
    setPickedId(target._id)
    if (reducedMotion()) { setShuffling(false); setShownId(target._id); return }
    setShuffling(true)
    let step = 0, last = shownId
    const tick = () => {
      if (step++ >= SHUFFLE_STEPS) { setShownId(target._id); setShuffling(false); return }
      last = randomOther(pool, last)._id
      setShownId(last)
      timer.current = setTimeout(tick, SHUFFLE_MS + step * 12)
    }
    tick()
  }

  const close = () => { clearTimeout(timer.current); setPickedId(null); setShownId(null); setShuffling(false) }

  // An entry that leaves the pool (status changed, deleted) closes the card
  const picked = pool.find(d => d._id === pickedId) || null
  const shown = pool.find(d => d._id === shownId) || picked
  return { picked, shown, shuffling, open: !!picked, pickNext, close }
}
