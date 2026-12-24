// A long list a part at a time: the first rows at once, and more well before
// you scroll to them. Hundreds of rows at a time open slowly and scroll badly.
import { startTransition, useEffect, useState } from 'react'
import { useLocation } from 'react-router-dom'

const FIRST = 60, MORE = 40
const AHEAD = 2 // screens drawn past the one you're on
const counts = new Map() // location.key -> rows drawn, so Back can return to the same place

/** The part of `list` to draw now. */
export function useGrowingList(list) {
  const { key } = useLocation()
  const [count, setCount] = useState(() => counts.get(key) || FIRST)
  const more = count < list.length

  useEffect(() => { counts.set(key, count) }, [key, count])
  useEffect(() => {
    if (!more) return
    const check = () => {
      const left = document.documentElement.scrollHeight - window.scrollY - window.innerHeight
      if (left < window.innerHeight * AHEAD) startTransition(() => setCount(count + MORE))
    }
    check()
    window.addEventListener('scroll', check, { passive: true })
    window.addEventListener('resize', check)
    return () => { window.removeEventListener('scroll', check); window.removeEventListener('resize', check) }
  }, [more, count])

  return more ? list.slice(0, count) : list
}
