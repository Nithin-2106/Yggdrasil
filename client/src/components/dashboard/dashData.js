// What the Dashboard's boxes say, worked out from your list and the
// catalogues (no React here).
import { filmWord, REALM_META } from '../featureTheme'
import { canGoOn } from '../mylist/listModel'
import { lastTouched } from './dashKit'
import { shortDate, startsText } from '../../utils/releaseDates'

const DAY_MS = 24 * 60 * 60 * 1000
const midnight = t => new Date(t).setHours(0, 0, 0, 0)
/** Calendar days from now until then (rounded: a day can be 23 hours long). */
export const daysUntil = (at, now) => Math.round((midnight(at) - midnight(now)) / DAY_MS)
const clock = at => new Date(at).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })
const dayMonth = at => new Date(at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })
const weekday = at => new Date(at).toLocaleDateString('en-GB', { weekday: 'long' })

// ── What comes next ─────────────────────────────────────────────────────────
/**
 * A title's next episode, { ep, season?, at (ms), timed: whether the hour is
 * known }, as { text: 'Ep 5 at 18:30', when: 'today at 18:30', soon: it is today, days }.
 * null when there is none within a month.
 */
export function nextNote(next, now) {
  const days = next ? daysUntil(next.at, now) : -1
  if (days < 0 || days > 30) return null
  const hour = days === 0 && next.timed ? `at ${clock(next.at)}` : ''
  const when = days === 0 ? 'today' : days === 1 ? 'tomorrow' : `on ${days < 7 ? weekday(next.at) : dayMonth(next.at)}`
  return { text: `${next.season > 1 ? `S${next.season} ` : ''}Ep ${next.ep} ${hour || when}`, when: hour ? `today ${hour}` : when, soon: days === 0, days }
}

/** The next seven days' episodes, [{ ep, at, timed, planned, … }], day by day; days with none are left out. */
export function weekDays(episodes, now) {
  const days = new Map()
  for (const e of [...episodes].sort((a, b) => a.at - b.at || !!a.planned - !!b.planned)) {
    const n = daysUntil(e.at, now)
    if (n < 0 || n > 6) continue
    if (!days.has(n)) days.set(n, { key: n, today: n === 0, name: n === 0 ? 'Today' : n === 1 ? 'Tomorrow' : weekday(e.at), date: dayMonth(e.at), items: [] })
    days.get(n).items.push({ ...e, time: !e.timed ? '' : e.at <= now ? 'out now' : clock(e.at) })
  }
  return [...days.values()]
}

/** An upcoming title's { day: '9 Jan 2027', when: 'in 12 days' }. start: { year, month, day }, any part unknown. */
export function premiere(start, season) {
  const when = startsText(start, season), day = shortDate(start)
  return { when, day: day === when ? '' : day }
}
// Unknown months and days come last in their year or month
const order = d => (d?.year || 9999) * 10000 + (d?.month || 13) * 100 + (d?.day || 32)
// (a year alone says little: after the ones with a month)
const nearest = d => (d?.month ? 0 : 1e8) + order(d)
/** Titles still to come, the soonest first. today: { year, month, day } */
export const toCome = (items, today) => items.filter(m => order(m.start) >= order(today)).sort((a, b) => nearest(a.start) - nearest(b.start))

// ── Your list ───────────────────────────────────────────────────────────────
/** What you're on, the last touched first; `touched` { id: when } says when that was, where given. */
export const onTheGo = (entries, active, touched = {}) => {
  const when = e => touched[e._id] ?? lastTouched(e)
  return entries.filter(e => e.status === active).sort((a, b) => when(b) - when(a))
}

/** Your place: { text: 'S2 · Ep 4 of 16', part: 0 to 1, or null when the total isn't known, more: whether a + belongs there }. */
export function placeOf(realm, entry) {
  const meta = REALM_META[realm], own = entry[meta.unit]
  if (!canGoOn(entry, meta.active)) return { text: filmWord(realm), part: null, more: false }
  const at = Number(own?.current) || 0, total = Number(own?.total) || 0
  const season = Number(entry.season?.current) > 0 && Number(entry.season?.total) > 1 ? `S${entry.season.current} · ` : ''
  return { text: `${season}${meta.unit === 'chapters' ? 'Ch' : 'Ep'} ${at}${total ? ` of ${total}` : ''}`, part: total ? Math.min(1, at / total) : null, more: true }
}

/** The last ones added, the newest first. */
export const lastAdded = (entries, count) => [...entries].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt)).slice(0, count)

// ── Because you liked ───────────────────────────────────────────────────────
const LIKED = 7
/** The three titles you rated highest (7 or more). */
export const likedSeeds = (entries, idKey) => entries
  .filter(e => Number(e.rating) >= LIKED && Number(e[idKey]) > 0)
  .sort((a, b) => b.rating - a.rating || lastTouched(b) - lastTouched(a))
  .slice(0, 3)

// Covers under each, so one, two or three groups fill the box alike
const EACH = [0, 8, 4, 3]
/** Shares out what was recommended for each seed: no title twice, none that `has` says you have. lists: one per seed. */
export function shareOut(seeds, lists, has) {
  const queues = lists.map(l => l.filter(m => !has(m)))
  const each = EACH[queues.filter(q => q.length).length]
  const seen = new Set(), groups = seeds.map(() => [])
  for (let round = 0; round < each; round++) {
    queues.forEach((q, i) => {
      let m = q.shift()
      while (m && seen.has(m.key)) m = q.shift()
      if (m) { seen.add(m.key); groups[i].push(m) }
    })
  }
  return seeds.map((seed, i) => ({ seed, items: groups[i] })).filter(g => g.items.length)
}
