// Small helpers shared by Valhalla's newer pages (characters, people,
// spotlight): the reader's 18+ choice, roles.
import { useEffect, useRef, useState } from 'react'
import { readAdultPref } from './adultPref'
import { getCover } from '../../utils/anilistSearch'

/** What the reader may see: adult titles only if they opted in, and only ones with a cover. `mediaOf` finds an item's title. */
export function visibleMedia(list, mediaOf = m => m) {
  const adult = readAdultPref()
  const seen = new Set()
  return (list || []).filter(item => {
    const m = mediaOf(item)
    if (!m || seen.has(m.id)) return false
    if (m.isAdult && !adult) return false
    if (!getCover(m)) return false
    seen.add(m.id)
    return true
  })
}

/** A staff role grouped as Story / Art / Story & Art / Other. */
export function roleGroup(role) {
  const r = String(role || '')
  const story = /story|original (creator|work|author|concept|plan)|^original$|writer|script/i.test(r)
  const art = /\bart\b|artist|illustrat/i.test(r)
  if (story && art) return 'Story & Art'
  if (story) return 'Story'
  if (art) return 'Art'
  return 'Other'
}

/** "Story" and "Art" for the same title merge into "Story & Art". */
export function mergeRoles(groups) {
  const set = new Set(groups)
  if (set.has('Story & Art') || (set.has('Story') && set.has('Art'))) return 'Story & Art'
  if (set.has('Story')) return 'Story'
  if (set.has('Art')) return 'Art'
  return 'Other'
}

/** `[ref, visible]`: visible turns true once the element is near the screen. */
export function useWhenVisible(margin = '300px') {
  const ref = useRef(null)
  const [visible, setVisible] = useState(false)
  useEffect(() => {
    if (visible) return undefined
    const el = ref.current
    if (!el || typeof IntersectionObserver === 'undefined') { setVisible(true); return undefined }
    const io = new IntersectionObserver(entries => {
      if (entries.some(e => e.isIntersecting)) setVisible(true)
    }, { rootMargin: margin })
    io.observe(el)
    return () => io.disconnect()
  }, [visible, margin])
  return [ref, visible]
}
