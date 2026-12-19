// Small helpers shared by Valhalla's newer pages (characters, people,
// rankings, spotlight, shelves): the reader's 18+ choice, dates, roles.
import { useEffect, useRef, useState } from 'react'
import { readAdultPref } from './adultPref'
import { getCover } from '../../utils/anilistSearch'

/** Titles the reader may see: adult ones only if they opted in, and only ones with a cover. */
export function visibleMedia(list, { needCover = true } = {}) {
  const adult = readAdultPref()
  const seen = new Set()
  return (list || []).filter(m => {
    if (!m || seen.has(m.id)) return false
    if (m.isAdult && !adult) return false
    if (needCover && !getCover(m)) return false
    seen.add(m.id)
    return true
  })
}

// AniList's genres, as Browse offers them (the adult-only one left out)
export const GENRES = [
  'Action', 'Adventure', 'Comedy', 'Drama', 'Ecchi', 'Fantasy', 'Horror', 'Mahou Shoujo', 'Mecha',
  'Music', 'Mystery', 'Psychological', 'Romance', 'Sci-Fi', 'Slice of Life', 'Sports', 'Supernatural', 'Thriller',
]

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']

/** "5 May", "5 May 1997", "May 1997", "1997" or null. */
export function fuzzyDateText(d) {
  if (!d) return null
  const { year, month, day } = d
  if (month && day) return `${day} ${MONTHS[month - 1]}${year ? ` ${year}` : ''}`
  if (month && year) return `${MONTHS[month - 1]} ${year}`
  if (year) return String(year)
  return null
}

/**
 * When an upcoming title starts, relative to `now`: "Today", "Tomorrow",
 * "in 12 days", "in 3 months", "March 2027", "2027" or "Date to be announced".
 */
export function startsText(d, now = new Date()) {
  if (!d?.year) return 'Date to be announced'
  if (!d.month) return d.year === now.getFullYear() ? 'Later this year' : String(d.year)
  if (!d.day) {
    const months = (d.year - now.getFullYear()) * 12 + (d.month - 1 - now.getMonth())
    if (months <= 0) return 'This month'
    if (months === 1) return 'Next month'
    return `${MONTHS[d.month - 1]} ${d.year}`
  }
  const start = new Date(d.year, d.month - 1, d.day)
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  const days = Math.round((start - today) / 86400000)
  if (days < 0) return 'Starting soon'
  if (days === 0) return 'Today'
  if (days === 1) return 'Tomorrow'
  if (days < 60) return `in ${days} days`
  const months = Math.round(days / 30.4)
  if (months < 12) return `in ${months} months`
  return `${MONTHS[d.month - 1]} ${d.year}`
}

/** A staff role grouped as Story / Art / Story & Art / Other. */
export function roleGroup(role) {
  const r = String(role || '')
  const story = /story|original|writer|script/i.test(r)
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

/** The main story/art credit of a ranked title: "Name" or "Name & Name". */
export function authorLine(media) {
  const edges = media?.staff?.edges || []
  const names = []
  for (const e of edges) {
    if (roleGroup(e.role) === 'Other') continue
    const n = e.node?.name?.full
    if (n && !names.includes(n)) names.push(n)
  }
  return names.slice(0, 2).join(' & ')
}

/** "1.2M", "45.3K", "980". */
export function compactNumber(n) {
  if (!(n > 0)) return '0'
  if (n >= 1e6) return `${(n / 1e6).toFixed(n >= 1e7 ? 0 : 1)}M`
  if (n >= 1e3) return `${(n / 1e3).toFixed(n >= 1e5 ? 0 : 1)}K`
  return String(n)
}

/** The reader's motion preference, read when needed. */
export function prefersReducedMotion() {
  return typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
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
