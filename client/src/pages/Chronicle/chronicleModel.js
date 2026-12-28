// What the Chronicle draws, worked out from the history events and kept free
// of React so it can be tested.
import { REALM_KEYS } from '../../components/featureTheme'
import { listed } from '../../utils/display'
import { dayKey, groupByDay, isFilmEvent, mergeRuns, unitsOf } from '../../utils/history'

/** "12 episodes, 1 movie and 3 chapters"; '' when none. */
export function amountText({ episodes = 0, movies = 0, chapters = 0 }) {
  const say = (n, one) => (n ? `${n.toLocaleString()} ${one}${n === 1 ? '' : 's'}` : '')
  return listed([say(episodes, 'episode'), say(movies, 'movie'), say(chapters, 'chapter')].filter(Boolean))
}

// What an event counts towards
const countOf = ev => (ev.realm === 'manga' ? 'chapters' : isFilmEvent(ev) ? 'movies' : 'episodes')

const titleOf = ev => `${ev.realm}:${ev.entryId}`

/**
 * The titles finished in some events (newest first): title → when, the last
 * time. That is marking one Completed, or adding it as one you've completed;
 * not one finished long before, nor one taken back the same day.
 */
function finishes(events) {
  const out = new Map(), undone = new Map()
  for (const ev of events) {
    if (ev.kind !== 'status' && ev.kind !== 'added') continue
    const key = titleOf(ev)
    if (ev.from === 'Completed') undone.set(key, dayKey(ev.at))
    if (ev.to === 'Completed' && !ev.past && !out.has(key) && undone.get(key) !== dayKey(ev.at)) out.set(key, ev.at)
  }
  return out
}

/** Episodes, movies, chapters and finished titles in some events. */
export function totals(events) {
  const t = { episodes: 0, movies: 0, chapters: 0, finished: 0 }
  for (const ev of events) t[countOf(ev)] += unitsOf(ev)
  t.finished = finishes(events).size
  return t
}

/**
 * Every day of a calendar year, oldest first. Each: { key, date, ahead (still
 * to come), a count of units per realm key, units, events, episodes, movies,
 * chapters }.
 */
export function yearDays(events, year, now = new Date()) {
  const today = dayKey(now)
  const days = []
  const at = new Map()
  for (let i = 1; ; i++) {
    const date = new Date(year, 0, i, 12)
    if (date.getFullYear() !== year) break
    const key = dayKey(date)
    const day = { key, date, ahead: key > today, units: 0, events: 0, episodes: 0, movies: 0, chapters: 0 }
    for (const r of REALM_KEYS) day[r] = 0
    days.push(day)
    at.set(day.key, day)
  }
  for (const ev of events) {
    const day = at.get(dayKey(ev.at))
    if (!day) continue
    const n = unitsOf(ev)
    day[ev.realm] += n
    day.units += n
    day.events++
    day[countOf(ev)] += n
  }
  return days
}

/** A day's events, one group per title, with back-to-back progress joined. */
function byTitle(events) {
  const groups = new Map()
  for (const ev of events) {
    const k = titleOf(ev)
    if (!groups.has(k)) groups.set(k, { key: k, realm: ev.realm, title: ev.title, coverImage: ev.coverImage, externalId: ev.externalId, tmdbKind: ev.tmdbKind, events: [] })
    groups.get(k).events.push(ev)
  }
  return [...groups.values()].map(g => ({
    ...g,
    events: mergeRuns(g.events),
    finished: finishes(g.events).size > 0,
  }))
}

/** Events (newest first) as days of titles, newest day first. */
export const daysOf = events => groupByDay(events).map(d => ({ key: d.key, date: d.date, titles: byTitle(d.events) }))

/** The twelve months of a year: { n, date, days (with something logged), events, ...totals }. */
export function monthsOf(events, year) {
  const months = Array.from({ length: 12 }, (_, n) => ({ n, date: new Date(year, n, 1), events: [] }))
  for (const ev of events) months[new Date(ev.at).getMonth()].events.push(ev)
  return months.map(m => ({ ...m, ...totals(m.events), days: new Set(m.events.map(e => dayKey(e.at))).size }))
}

/**
 * Every title you moved forward or finished, most days first: { key, realm,
 * title, coverImage, days, units, film, first, last, done (when it was
 * finished, if it was), status (after the newest event), rating }.
 */
export function companions(events) {
  const all = new Map(), done = finishes(events)
  for (const ev of events) { // newest first
    const key = titleOf(ev)
    let t = all.get(key)
    if (!t) all.set(key, t = { key, realm: ev.realm, title: ev.title, coverImage: ev.coverImage, externalId: ev.externalId, tmdbKind: ev.tmdbKind, film: isFilmEvent(ev), status: ev.status, on: new Set(), units: 0, last: ev.at, done: done.get(key) || null, rating: undefined })
    t.first = ev.at
    const n = unitsOf(ev)
    if (n) { t.units += n; t.on.add(dayKey(ev.at)) }
    if (ev.kind === 'rating' && t.rating === undefined) t.rating = ev.to
  }
  return [...all.values()].filter(t => t.units || t.done)
    // (Lines from a backup file don't say where the title stood)
    .map(({ on, ...t }) => ({ ...t, status: t.status || (t.done ? 'Completed' : ''), days: on.size }))
    .sort((x, y) => y.days - x.days || y.units - x.units || x.title.localeCompare(y.title))
}

/** What you did on this date in earlier years, one group per title. */
export function onThisDay(events, now = new Date()) {
  return groupByDay(events.filter(e => {
    const d = new Date(e.at)
    return d.getFullYear() < now.getFullYear() && d.getMonth() === now.getMonth() && d.getDate() === now.getDate()
  })).flatMap(d => byTitle(d.events).map(t => ({ ...t, years: now.getFullYear() - d.date.getFullYear() })))
}
