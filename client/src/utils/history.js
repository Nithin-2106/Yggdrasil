// Watch and read history: every list change the server logged
// (GET /api/account/history). Helpers to fetch, describe and summarise it.
import axios from 'axios'

const REALM_UNIT = {
  anime: { one: 'episode', many: 'episodes', verb: 'Watched', short: 'ep' },
  manga: { one: 'chapter', many: 'chapters', verb: 'Read', short: 'ch' },
  drama: { one: 'episode', many: 'episodes', verb: 'Watched', short: 'ep' },
  screen: { one: 'episode', many: 'episodes', verb: 'Watched', short: 'ep' },
}

export async function fetchHistory({ realm, entryId, before, limit = 100 } = {}) {
  const params = { limit }
  if (realm) params.realm = realm
  if (entryId) params.entryId = entryId
  if (before) params.before = before
  const res = await axios.get('/api/account/history', { params })
  return { events: Array.isArray(res.data?.events) ? res.data.events : [], more: !!res.data?.more, first: res.data?.first || null }
}

/**
 * A bit more than a year of events, newest first (at most 3,000).
 * `more`: there are older ones; `first`: when the oldest of all was.
 */
export async function fetchHistoryYear() {
  const stop = Date.now() - 400 * 86400000
  let events = []
  let more = true
  let first = null
  for (let page = 0; page < 6 && more; page++) {
    const last = events[events.length - 1]
    if (last && new Date(last.at).getTime() < stop) break
    let r
    // A later page failing still leaves the newer ones to show
    try { r = await fetchHistory({ limit: 500, before: last?.at }) } catch (err) { if (!page) throw err; break }
    events = [...events, ...r.events]
    more = r.more
    first ||= r.first
  }
  return { events, more, first }
}

export async function deleteHistoryEvent(id) {
  await axios.post('/api/account/history-delete', { id })
}

/** Whether it is about a film, which counts as one, not as an episode. */
export const isFilmEvent = ev => ev.tmdbKind === 'movie' || !!ev.film

/** One line for an event: "Watched episodes 3–5", "Marked Completed". */
export function describeEvent(ev) {
  const u = REALM_UNIT[ev.realm] || REALM_UNIT.anime
  if (ev.kind === 'added') return `Added to ${ev.to || 'your list'}`
  if (ev.kind === 'status') return ev.to === 'Completed' ? 'Finished it' : `Moved to ${ev.to}`
  if (ev.kind === 'rating') return ev.to == null ? 'Removed the rating' : `Rated it ${ev.to}/10`
  if (ev.kind === 'progress') {
    const from = Number(ev.from) || 0
    const to = Number(ev.to) || 0
    if (isFilmEvent(ev)) return to > from ? 'Watched it' : 'Marked it not watched'
    if (to < from) return `Went back to ${u.one} ${to}`
    if (to > from && to - from <= 1) return `${u.verb} ${u.one} ${to}`
    if (from === 0) return `${u.verb} ${u.many} 1–${to}`
    return `${u.verb} ${u.many} ${Math.floor(from) + 1}–${to}`
  }
  return ''
}

/** How many episodes/chapters an event moved forward (0 for going back). */
export function unitsOf(ev) {
  if (ev.kind !== 'progress') return 0
  return Math.max(0, (Number(ev.to) || 0) - (Number(ev.from) || 0))
}

/** A local yyyy-mm-dd day key. */
export function dayKey(date) {
  const d = new Date(date)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

/**
 * Per-day totals and streaks from a list of events.
 * days: Map(dayKey → { units, events }); current/longest streak in days.
 */
export function summariseHistory(events, now = new Date()) {
  const days = new Map()
  for (const ev of events) {
    const k = dayKey(ev.at)
    const d = days.get(k) || { units: 0, events: 0 }
    d.units += unitsOf(ev)
    d.events += 1
    days.set(k, d)
  }
  // Streaks count days with any activity.
  const active = new Set(days.keys())
  const step = (d, by) => { const x = new Date(d); x.setDate(x.getDate() + by); return x }
  let current = 0
  let cursor = new Date(now)
  if (!active.has(dayKey(cursor))) cursor = step(cursor, -1) // today not done yet: count from yesterday
  while (active.has(dayKey(cursor))) { current++; cursor = step(cursor, -1) }
  let longest = 0
  for (const k of active) {
    const prev = dayKey(step(new Date(`${k}T12:00:00`), -1))
    if (active.has(prev)) continue
    let len = 0
    let c = new Date(`${k}T12:00:00`)
    while (active.has(dayKey(c))) { len++; c = step(c, 1) }
    longest = Math.max(longest, len)
  }
  return { days, current, longest }
}

/** Groups events by local day, newest day first. */
export function groupByDay(events) {
  const groups = []
  let last = null
  for (const ev of events) {
    const k = dayKey(ev.at)
    if (!last || last.key !== k) { last = { key: k, date: new Date(ev.at), events: [] }; groups.push(last) }
    last.events.push(ev)
  }
  return groups
}

/** Collapses back-to-back progress steps on the same title the same day. */
export function mergeRuns(events) {
  const out = []
  for (const ev of events) {
    const prev = out[out.length - 1]
    if (prev && ev.kind === 'progress' && prev.kind === 'progress' && String(prev.entryId) === String(ev.entryId)
        && dayKey(prev.at) === dayKey(ev.at) && Number(ev.to) === Number(prev.from)
        && unitsOf(ev) > 0 && unitsOf(prev) > 0) { // a step back stays its own line
      // events are newest first: prev covers later progress
      out[out.length - 1] = { ...prev, from: ev.from, merged: (prev.merged || 1) + 1 }
      continue
    }
    out.push(ev)
  }
  return out
}
