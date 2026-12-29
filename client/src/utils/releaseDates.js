// How a title's release date reads, the same in every realm. Dates are
// { year, month, day }, any part of them unknown.
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
const DAY_MS = 86400000

/** A local calendar day, as TMDB writes them ('YYYY-MM-DD') */
export function isoDay(offsetDays = 0) {
  const d = new Date()
  d.setDate(d.getDate() + offsetDays)
  const pad = n => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

/** "5 Dec 2000", "Dec 2000", "5 Dec" (no year), "2000" or '' */
export function shortDate(d) {
  if (!d || (!d.month && !d.year)) return ''
  if (!d.month) return String(d.year)
  return [d.day || '', MONTHS[d.month - 1], d.year || ''].filter(Boolean).join(' ')
}

/**
 * When an upcoming title starts: "today", "tomorrow", "in 12 days", then its
 * month ("Mar 2027"), its season ("Spring 2027"), its year, or "TBA".
 */
export function startsText(d, season = '', now = new Date()) {
  if (d?.year && d.month && d.day) {
    const days = Math.round((new Date(d.year, d.month - 1, d.day) - new Date(now.getFullYear(), now.getMonth(), now.getDate())) / DAY_MS)
    if (days < 0) return 'soon' // its day passed, and the site still says it isn't out
    if (days === 0) return 'today'
    if (days === 1) return 'tomorrow'
    if (days < 60) return `in ${days} days`
  }
  if (d?.year && d.month) {
    const months = (d.year - now.getFullYear()) * 12 + d.month - 1 - now.getMonth()
    if (months < 0) return 'soon'
    return months ? `${MONTHS[d.month - 1]} ${d.year}` : 'this month'
  }
  if (d?.year < now.getFullYear()) return 'soon'
  return season || (d?.year ? String(d.year) : 'TBA')
}
