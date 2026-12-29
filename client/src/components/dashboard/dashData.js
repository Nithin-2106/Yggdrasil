// What the Dashboard's boxes say, worked out from your list and the
// catalogues (no React here).
import { filmWord, REALM_META } from '../featureTheme'
import { isFilm } from '../mylist/listModel'
import { lastTouched } from './dashKit'
import { shortDate, startsText } from '../../utils/releaseDates'

const DAY_MS = 24 * 60 * 60 * 1000
const midnight = t => new Date(t).setHours(0, 0, 0, 0)
/** Calendar days from now until then (rounded: a day can be 23 hours long). */
export const daysUntil = (at, now) => Math.round((midnight(at) - midnight(now)) / DAY_MS)
const clock = at => new Date(at).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })
const dayMonth = at => new Date(at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })
const weekday = at => new Date(at).toLocaleDateString('en-GB', { weekday: 'long' })

// ── Trending ────────────────────────────────────────────────────────────────
const SLIDES = 5
/**
 * [the slides, the others]: the first five trending titles that have a wide
 * picture (a cover stretched that far is only a blur), or the first five when
 * none has. Too few to share out: both show them all.
 */
export function slidesOf(items) {
  const wide = items.filter(m => m.art && !m.art.isCover)
  const slides = (wide.length ? wide : items).slice(0, SLIDES)
  const rest = items.filter(m => !slides.includes(m))
  return [slides, rest.length > 1 ? rest : items]
}

// ── What comes next ─────────────────────────────────────────────────────────
/**
 * A title's next episode, { ep, season?, at (ms), timed: whether the hour is
 * known, guess: the day is worked out, not announced }, as
 * { text: 'Ep 5 at 18:30', soon: it is today }.
 * null when there is none within a month.
 */
export function nextNote(next, now, unit = 'Ep') {
  const days = next ? daysUntil(next.at, now) : -1
  if (days < 0 || days > 30) return null
  const when = days === 0 ? (next.timed ? `at ${clock(next.at)}` : 'today') : days === 1 ? 'tomorrow' : `on ${days < 7 ? weekday(next.at) : dayMonth(next.at)}`
  return { text: `${next.season > 1 ? `S${next.season} ` : ''}${unit} ${next.ep} ${next.guess ? `expected ${when.replace('on ', '')}` : when}`, soon: days === 0 }
}

/**
 * The next seven days' episodes, [{ ep, at, timed, planned, … }], day by day; days with none
 * are left out. Several of a title on one day are one line, `to` the last of them.
 */
export function weekDays(episodes, now) {
  const days = new Map()
  for (const e of [...episodes].sort((a, b) => a.at - b.at || !!a.planned - !!b.planned)) {
    const n = daysUntil(e.at, now)
    if (n < 0 || n > 6) continue
    if (!days.has(n)) days.set(n, { key: n, today: n === 0, name: n === 0 ? 'Today' : n === 1 ? 'Tomorrow' : weekday(e.at), date: dayMonth(e.at), items: [] })
    const { items } = days.get(n), same = e.entry && items.find(i => i.entry === e.entry && i.season === e.season && (i.to ?? i.ep) + 1 === e.ep)
    if (same) same.to = e.ep
    else items.push({ ...e, time: e.out ? 'out now' : e.guess ? 'expected' : !e.timed ? '' : e.at <= now ? 'out now' : clock(e.at) })
  }
  return [...days.values()]
}

/**
 * What comes after those seven days: each title's next one that has none in
 * them, the soonest first, as one more "day"; null when there is none.
 */
export function laterOn(episodes, now, count) {
  const next = new Map()
  for (const e of [...episodes].sort((a, b) => a.at - b.at)) {
    if (daysUntil(e.at, now) >= 0 && !next.has(e.entry._id)) next.set(e.entry._id, e)
  }
  const items = [...next.values()].filter(e => daysUntil(e.at, now) > 6).slice(0, count)
  return items.length ? { key: 'later', name: 'Later', date: '', items: items.map(e => ({ ...e, time: `${e.guess ? 'expected ' : ''}${dayMonth(e.at)}` })) } : null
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

/** Your place: 'S2 · Ep 4 of 16', or what it is when it has no episodes. */
export function placeOf(realm, entry) {
  const meta = REALM_META[realm], own = entry[meta.unit]
  if (isFilm(entry)) return filmWord(realm)
  const at = Number(own?.current) || 0, total = Number(own?.total) || 0
  const season = Number(entry.season?.current) > 0 && Number(entry.season?.total) > 1 ? `S${entry.season.current} · ` : ''
  return `${season}${meta.unit === 'chapters' ? 'Ch' : 'Ep'} ${at}${total ? ` of ${total}` : ''}`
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
