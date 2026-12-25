// What the Chronicle draws, worked out from the history events and kept free
// of React so it can be tested.
import { REALM_KEYS } from '../../components/featureTheme'
import { listed } from '../../utils/display'
import { dayKey, groupByDay, mergeRuns, unitsOf } from '../../utils/history'

export const YEAR_DAYS = 365

/** "12 episodes, 1 movie and 3 chapters"; '' when none. */
export function amountText({ episodes = 0, movies = 0, chapters = 0 }) {
  const say = (n, one) => (n ? `${n.toLocaleString()} ${one}${n === 1 ? '' : 's'}` : '')
  return listed([say(episodes, 'episode'), say(movies, 'movie'), say(chapters, 'chapter')].filter(Boolean))
}

// What an event counts towards
const countOf = ev => (ev.realm === 'manga' ? 'chapters' : ev.tmdbKind === 'movie' ? 'movies' : 'episodes')

/** Episodes, movies, chapters and finished titles in some events. */
export function totals(events) {
  const t = { episodes: 0, movies: 0, chapters: 0, finished: 0 }
  for (const ev of events) {
    t[countOf(ev)] += unitsOf(ev)
    if (ev.kind === 'status' && ev.to === 'Completed') t.finished++
  }
  return t
}

/**
 * The last 365 days, oldest first and ending today. Each: { key, date,
 * a count of units per realm key, units, events, episodes, movies, chapters, titles }.
 */
export function yearDays(events, now = new Date()) {
  const days = []
  const at = new Map()
  for (let i = YEAR_DAYS - 1; i >= 0; i--) {
    const date = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i, 12)
    const day = { key: dayKey(date), date, units: 0, events: 0, episodes: 0, movies: 0, chapters: 0, titles: [] }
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
    if (!day.titles.some(t => t.entryId === ev.entryId)) day.titles.push(ev)
  }
  return days
}

/** A day's events, one group per title, with back-to-back progress joined. */
function byTitle(events) {
  const groups = new Map()
  for (const ev of events) {
    const k = `${ev.realm}:${ev.entryId}`
    if (!groups.has(k)) groups.set(k, { key: k, realm: ev.realm, title: ev.title, coverImage: ev.coverImage, externalId: ev.externalId, tmdbKind: ev.tmdbKind, events: [] })
    groups.get(k).events.push(ev)
  }
  return [...groups.values()].map(g => ({
    ...g,
    events: mergeRuns(g.events),
    finished: g.events.some(e => e.kind === 'status' && e.to === 'Completed'),
  }))
}

/**
 * Events (newest first) as months of days of titles. Only the newest `limit`
 * days are listed, but a month's totals cover all of it.
 */
export function timeline(events, limit) {
  const days = groupByDay(events)
  const months = []
  days.forEach((d, i) => {
    const key = d.key.slice(0, 7)
    let m = months[months.length - 1]
    if (m?.key !== key) { m = { key, date: d.date, days: [], events: [] }; months.push(m) }
    m.events.push(...d.events)
    if (i < limit) m.days.push({ key: d.key, date: d.date, titles: byTitle(d.events) })
  })
  return {
    dayCount: days.length,
    dayIndex: key => days.findIndex(d => d.key === key),
    months: months.filter(m => m.days.length).map(({ events: all, ...m }) => ({ ...m, ...totals(all) })),
  }
}

/** What you did on this date in earlier years, one group per title. */
export function onThisDay(events, now = new Date()) {
  return groupByDay(events.filter(e => {
    const d = new Date(e.at)
    return d.getFullYear() < now.getFullYear() && d.getMonth() === now.getMonth() && d.getDate() === now.getDate()
  })).flatMap(d => byTitle(d.events).map(t => ({ ...t, years: now.getFullYear() - d.date.getFullYear() })))
}
