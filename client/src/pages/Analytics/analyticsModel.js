// The sums behind Analytics, from your lists and your watch/read history.
// Entries carry `__type`, their realm's key.
import { dayKey, isFilmEvent, summariseHistory, unitsOf } from '../../utils/history'
import { calendarDate } from '../../utils/display'

const AVG_MINUTES = { anime: 24, manga: 5, drama: 65, screen: 45 }
const MOVIE_MINUTES = { anime: 100, drama: 115, screen: 110 }
const DAY = 86400000

// The realms' colours, deepened for large areas. In this order neighbouring
// layers stay apart for colour-blind readers.
const LAYERS = [
  { key: 'anime', color: '#1fae7c' },
  { key: 'drama', color: '#2b86d9' },
  { key: 'manga', color: '#cf8f1f' },
  { key: 'screen', color: '#b77cf0' },
]
// Checked for colour-blind readers too
const STATUS = [
  { key: 'active', label: 'In progress', match: ['watching', 'reading'], color: '#3A8FD9' },
  { key: 'done', label: 'Completed', match: ['completed'], color: '#2FA872' },
  { key: 'hold', label: 'On hold', match: ['on hold'], color: '#C08A1E' },
  { key: 'drop', label: 'Dropped', match: ['dropped'], color: '#D94F63' },
  { key: 'plan', label: 'Planned', match: ['plan to watch', 'plan to read'], color: '#9B7BEA' },
  { key: 'unsure', label: 'Undecided', match: ['undecided'], color: '#B4BAC6' },
  { key: 'no', label: 'Not interested', match: ['not interested'], color: '#646C7C' },
]

const statusOf = e => STATUS.find(s => s.match.includes(String(e.status || '').toLowerCase()))?.key || 'plan'
export const progressOf = e => (e.__type === 'manga' ? e.chapters?.current : e.episodes?.current) || 0
export const totalOf = e => (e.__type === 'manga' ? e.chapters?.total : e.episodes?.total) || null
export const repeatsOf = e => (e.__type === 'manga' ? e.rereadCount : e.rewatchCount) || 0
export const isFilm = e => e.format === 'Movie' || e.tmdbKind === 'movie'
const finishedAt = e => calendarDate(e.dateCompleted)

export function minutesFor(e) {
  const units = progressOf(e)
  if (isFilm(e) && MOVIE_MINUTES[e.__type]) return (units > 0 || statusOf(e) === 'done') ? MOVIE_MINUTES[e.__type] : 0
  return units * AVG_MINUTES[e.__type]
}

/** Tells whether a logged change was to a film. */
function filmEvents(entries) {
  const films = new Set(entries.filter(isFilm).map(e => String(e._id)))
  return ev => isFilmEvent(ev) || films.has(String(ev.entryId))
}

/** Minutes a logged change took. Films count as films, not one episode. */
export function eventMinutes(entries) {
  const ofFilm = filmEvents(entries)
  return ev => {
    const units = unitsOf(ev)
    if (units > 0 && MOVIE_MINUTES[ev.realm] && ofFilm(ev)) return MOVIE_MINUTES[ev.realm]
    return units * (AVG_MINUTES[ev.realm] || 24)
  }
}

/** When a range begins; null for all time. '12m' is twelve whole months. */
export function rangeStart(range, now = new Date()) {
  if (range === 'year') return new Date(now.getFullYear(), 0, 1)
  if (range === '12m') return new Date(now.getFullYear(), now.getMonth() - 11, 1)
  return null
}

/**
 * The stones: one per month of the range, or one per year for all time.
 * Each has its hours and finished titles, by realm.
 */
export function buildStones({ entries, events, range, now = new Date() }) {
  const start = rangeStart(range, now)
  const done = entries.filter(e => statusOf(e) === 'done' && finishedAt(e))
  const stones = []
  if (start) {
    for (let d = new Date(start); d <= now; d.setMonth(d.getMonth() + 1)) {
      stones.push({ key: `${d.getFullYear()}-${d.getMonth()}`, label: d.toLocaleDateString(undefined, { month: 'short' }), full: d.toLocaleDateString(undefined, { month: 'long', year: 'numeric' }) })
    }
  } else if (done.length) {
    // A mistyped year (0202) mustn't raise a stone for each since
    const first = Math.max(1950, Math.min(...done.map(e => finishedAt(e).getFullYear())))
    for (let y = first; y <= now.getFullYear(); y++) stones.push({ key: String(y), label: String(y), full: String(y) })
  }
  const by = new Map(stones.map(s => [s.key, Object.assign(s, { minutes: {}, finished: [] })]))
  const keyOf = d => (start ? `${d.getFullYear()}-${d.getMonth()}` : String(d.getFullYear()))
  for (const e of done) by.get(keyOf(finishedAt(e)))?.finished.push(e)
  const minutes = eventMinutes(entries)
  for (const ev of events) {
    const s = by.get(keyOf(new Date(ev.at)))
    if (s) { s.minutes[ev.realm] = (s.minutes[ev.realm] || 0) + minutes(ev); s.logged = true }
  }
  for (const s of stones) s.finished.sort((a, b) => (b.rating || 0) - (a.rating || 0))
  return stones
}

/** The stones as columns of hours or of finished titles. */
export function stoneColumns(stones, metric) {
  return stones.map(s => {
    const parts = LAYERS.map(l => ({ ...l, value: metric === 'hours' ? (s.minutes[l.key] || 0) / 60 : s.finished.filter(e => e.__type === l.key).length }))
    return { label: s.label, full: s.full, parts, value: parts.reduce((n, p) => n + p.value, 0) }
  })
}

/** The headline figures, over the range where history allows it. */
export function overview({ entries, events, range, now = new Date() }) {
  const from = rangeStart(range, now)
  const end = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1)
  const inRange = d => !from || (d && d >= from && d < end)
  const scores = entries.filter(e => e.rating).map(e => e.rating).sort((a, b) => a - b)
  const mid = scores.length / 2
  const done = entries.filter(e => statusOf(e) === 'done')
  const logged = events.filter(ev => inRange(new Date(ev.at)))
  const minutes = eventMinutes(entries)
  const ofFilm = filmEvents(entries)
  const units = manga => logged.filter(ev => (ev.realm === 'manga') === manga && (manga || !ofFilm(ev))).reduce((n, ev) => n + unitsOf(ev), 0)
  const loggedHours = logged.reduce((n, ev) => n + minutes(ev), 0) / 60
  const days = done
    .filter(e => e.dateStarted && e.dateCompleted && inRange(finishedAt(e)))
    .map(e => Math.max(1, Math.round((new Date(e.dateCompleted) - new Date(e.dateStarted)) / DAY) + 1))
  const { current, longest } = summariseHistory(events)
  return {
    finished: done.filter(e => inRange(finishedAt(e))).length,
    // All time is estimated from the lists: history starts later than they do.
    // But they know a series only by the season you're in, so it is never less
    hours: from ? (logged.length ? loggedHours : null)
      : Math.max(loggedHours, entries.reduce((n, e) => n + minutesFor(e) * (1 + repeatsOf(e)), 0) / 60),
    episodes: units(false), chapters: units(true),
    activeDays: new Set(logged.map(ev => dayKey(ev.at))).size,
    averageDays: days.length ? Math.round(days.reduce((a, b) => a + b, 0) / days.length) : null,
    streak: current, longestStreak: longest,
    rated: scores.length,
    mean: scores.length ? scores.reduce((a, b) => a + b, 0) / scores.length : null,
    median: scores.length ? (scores.length % 2 ? scores[Math.floor(mid)] : (scores[mid - 1] + scores[mid]) / 2) : null,
  }
}

/** How many of each status. */
export const statusCounts = entries => STATUS.map(st => ({ ...st, n: entries.filter(e => statusOf(e) === st.key).length }))

export function scoreColumns(entries) {
  const cols = Array.from({ length: 10 }, (_, i) => ({ label: String(i + 1), value: 0 }))
  entries.forEach(e => { if (e.rating) cols[Math.min(9, Math.max(0, Math.round(e.rating) - 1))].value++ })
  return cols
}

/** Groups by label, biggest first, with your average score in each. */
export function groupBy(entries, labelsOf) {
  const m = new Map()
  for (const e of entries) for (const label of labelsOf(e)) {
    if (!label) continue
    const r = m.get(label) || { label, value: 0, sum: 0, rated: 0 }
    r.value++
    if (e.rating) { r.sum += e.rating; r.rated++ }
    m.set(label, r)
  }
  return [...m.values()]
    .map(({ sum, ...r }) => ({ ...r, score: r.rated ? sum / r.rated : null }))
    .sort((a, b) => b.value - a.value || a.label.localeCompare(b.label))
}
export const genresOf = e => e.genres || []
export const tagsOf = e => [...new Set((e.customTags || []).map(t => String(t).trim().toLowerCase().replace(/\s+/g, ' ')).filter(Boolean))].map(t => `#${t}`)
export function kindOf(e) {
  const film = isFilm(e)
  if (e.__type === 'anime') return [film ? 'Anime films' : !e.format || e.format === 'Series' ? 'Anime series' : `Anime ${e.format}s`]
  if (e.__type === 'manga') return [e.type || 'Manga']
  if (e.__type === 'screen') return [`English ${e.format === 'Special' ? 'TV movies' : film ? 'movies' : 'series'}`]
  return [`${e.type || 'Drama'}${film ? ' films' : 's'}`]
}

export function decadeColumns(entries, now = new Date()) {
  const m = new Map()
  for (const e of entries) {
    const y = Number(e.year)
    if (y >= 1900 && y <= now.getFullYear() + 3) { const d = Math.floor(y / 10) * 10; m.set(d, (m.get(d) || 0) + 1) }
  }
  if (!m.size) return []
  const ks = [...m.keys()]
  const out = []
  for (let d = Math.min(...ks); d <= Math.max(...ks); d += 10) out.push({ label: `${d}s`, value: m.get(d) || 0 })
  return out
}

/** What's planned, how long it would take, and what you've left lying. */
export function backlogOf({ entries, events, now = Date.now() }) {
  const planned = entries.filter(e => statusOf(e) === 'plan')
  const minutes = eventMinutes(entries)
  const planMinutes = planned.reduce((n, e) => n + (isFilm(e) ? MOVIE_MINUTES[e.__type] || 100 : (totalOf(e) || 12) * AVG_MINUTES[e.__type]), 0)
  // Over thirteen weeks, or as long as there has been a history (newest first)
  const weeks = events.length ? Math.min(13, Math.max(1, (now - new Date(events[events.length - 1].at)) / (7 * DAY))) : 13
  const weekly = events.filter(ev => now - new Date(ev.at) < 90 * DAY).reduce((n, ev) => n + minutes(ev), 0) / weeks
  return {
    planned: planned.length,
    hours: planMinutes / 60,
    weeks: weekly > 0 && planned.length ? Math.ceil(planMinutes / weekly) : null,
    stalled: entries
      .filter(e => statusOf(e) === 'active' && e.updatedAt && now - new Date(e.updatedAt) > 30 * DAY)
      .sort((a, b) => new Date(a.updatedAt) - new Date(b.updatedAt))
      .map(e => ({ e, days: Math.round((now - new Date(e.updatedAt)) / DAY) })),
  }
}

/** Your highest scores, and three small records. */
export function fameOf(entries) {
  const done = entries.filter(e => statusOf(e) === 'done')
  const pace = done
    .filter(e => e.dateStarted && e.dateCompleted && progressOf(e) >= 6)
    .map(e => ({ e, days: Math.max(1, Math.round((new Date(e.dateCompleted) - new Date(e.dateStarted)) / DAY) + 1) }))
  return {
    top: entries.filter(e => e.rating).sort((a, b) => b.rating - a.rating || progressOf(b) - progressOf(a)).slice(0, 6),
    longest: [...done].sort((a, b) => minutesFor(b) - minutesFor(a))[0],
    repeat: entries.filter(e => repeatsOf(e) > 0).sort((a, b) => repeatsOf(b) - repeatsOf(a))[0],
    fastest: pace.sort((a, b) => progressOf(b.e) / b.days - progressOf(a.e) / a.days)[0],
  }
}

/**
 * The last 53 weeks: each day with what was logged on it and the minutes it
 * took, how often each weekday had something, and the fullest days.
 */
export function rhythmOf({ entries, events, now = new Date() }) {
  const end = new Date(now); end.setHours(12, 0, 0, 0)
  const start = new Date(end); start.setDate(start.getDate() - 7 * 52 - start.getDay())
  const minutes = eventMinutes(entries)
  const by = new Map()
  for (const ev of events) {
    const key = dayKey(ev.at), d = by.get(key) || { units: 0, minutes: 0, events: 0 }
    d.units += unitsOf(ev); d.minutes += minutes(ev); d.events++
    by.set(key, d)
  }
  const days = []
  for (let d = new Date(start); d <= end; d.setDate(d.getDate() + 1)) {
    const key = dayKey(d)
    days.push({ key, date: new Date(d), units: 0, minutes: 0, events: 0, ...by.get(key) })
  }
  // Quarters of your own days, so one marathon doesn't dim all the others
  const sorted = days.filter(d => d.minutes > 0).map(d => d.minutes).sort((a, b) => a - b)
  const marks = [.35, .65, .9].map(q => sorted[Math.floor(sorted.length * q)])
  for (const d of days) d.level = d.minutes > 0 ? 1 + marks.filter(m => d.minutes > m).length : d.events ? 1 : 0
  const weeks = []
  days.forEach((d, i) => (weeks[Math.floor(i / 7)] ||= []).push(d))
  // Monday first
  const weekdays = [1, 2, 3, 4, 5, 6, 0].map(n => {
    const mine = days.filter(d => d.date.getDay() === n)
    return { date: mine[0].date, of: mine.length, value: mine.filter(d => d.units > 0).length }
  })
  return { weeks, weekdays, units: days.reduce((t, d) => t + d.units, 0), busiest: days.filter(d => d.minutes > 0).sort((a, b) => b.minutes - a.minutes).slice(0, 5) }
}
