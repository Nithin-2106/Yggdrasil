// How often a manga's chapters come out, and when the next is due (no React
// or network here)
import { weekEnd, weekStart } from '../../utils/week'

const DAY = 24 * 60 * 60 * 1000
const dayOf = iso => { const [y, m, d] = iso.split('-').map(Number); return new Date(y, m - 1, d) }
const between = (a, b) => Math.round((dayOf(b) - dayOf(a)) / DAY)
const number = chapter => parseFloat(chapter) || 0
const SLOWEST = 45 // days between chapters: rarer than this has no rhythm to go by

/**
 * MangaUpdates' last releases, [{ chapter, date: 'YYYY-MM-DD' }], as
 * { last: the day of the highest, gap: the usual days between two }; {} when
 * there are too few, or they come too rarely. Several groups can be at work at
 * once, each at its own chapter (321 on Tuesday, 316 on Wednesday), so a
 * chapter is measured against the one before it, not the last one out.
 */
export function rhythmOf(releases) {
  // Each chapter counts from the day its first translation came out
  const first = new Map()
  for (const { chapter, date } of releases || []) {
    const n = number(chapter)
    if (n && /^\d{4}-\d\d-\d\d$/.test(date || '') && !(first.get(n) <= date)) first.set(n, date)
  }
  const days = [...first].sort(([a], [b]) => a - b).map(([, date]) => date)
  // (0: several at once; less: another group's)
  const gaps = days.slice(1).map((d, i) => between(days[i], d)).filter(g => g > 0).sort((a, b) => a - b)
  const gap = gaps[Math.floor(gaps.length / 2)]
  return gap && gap <= SLOWEST ? { last: days.at(-1), gap } : {}
}

/**
 * What came out this week and what is due: [{ ep, at, out | guess }], as far as
 * Sunday, and always the next one. A day that went by without a chapter moves
 * on to the next in its rhythm; one long overdue is on a break, and nothing is
 * expected.
 */
export function releasesOf({ latest, last, gap }, now = Date.now()) {
  if (!last || !(latest > 0)) return []
  const from = dayOf(last), list = from.getTime() >= weekStart(now) ? [{ ep: latest, at: from.getTime(), out: true }] : []
  const since = Math.round((new Date(now).setHours(0, 0, 0, 0) - from) / DAY)
  if (since > Math.max(gap * 3, 21)) return list
  const due = new Date(from), end = weekEnd(now)
  due.setDate(due.getDate() + gap * Math.max(1, Math.ceil(since / gap)))
  let ep = Math.floor(latest)
  do {
    list.push({ ep: ++ep, at: due.getTime(), guess: true })
    due.setDate(due.getDate() + gap)
  } while (due.getTime() < end)
  return list
}
