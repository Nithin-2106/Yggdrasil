// What a year adds up to, worked out from your lists and your history and kept
// free of React so it can be tested.
import { REALM_KEYS, REALM_META } from '../../components/featureTheme'
import { calendarDate } from '../../utils/display'
import { dayKey, unitsOf } from '../../utils/history'
import { isFilm } from '../Analytics/analyticsModel'
import { companions, totals } from '../Chronicle/chronicleModel'

const DAY = 86400000
const yearOf = d => (d ? new Date(d).getFullYear() : null)
const totalOf = e => e.episodes?.total ?? e.chapters?.total ?? e.episodes?.current ?? e.chapters?.current ?? 0
const scoreOf = e => Number(e.rating) || 0
const mean = list => { const r = list.map(scoreOf).filter(Boolean); return r.length ? Math.round(r.reduce((a, b) => a + b, 0) / r.length * 10) / 10 : null }
const doneAt = e => (e.status === 'Completed' ? calendarDate(e.dateCompleted) : null)

/** Every year with something finished or added, and all since the `first` one logged, oldest first; this one always. */
export function yearsOf(lists, first, now = new Date()) {
  const set = new Set([now.getFullYear()])
  if (first) for (let y = yearOf(first); y < now.getFullYear(); y++) set.add(y)
  for (const e of Object.values(lists).flat()) for (const y of [yearOf(e.createdAt), yearOf(doneAt(e))]) if (y > 1900 && y <= now.getFullYear()) set.add(y)
  return [...set].sort((a, b) => a - b)
}

/** The longest unbroken row of days with something logged: { days, from, to }. */
function longestRun(events) {
  const keys = [...new Set(events.map(e => dayKey(e.at)))].sort()
  let best = null, from = null, last = null, n = 0
  for (const k of keys) {
    const at = new Date(`${k}T12:00:00`)
    if (last && Math.round((at - last) / DAY) === 1) n++
    else { from = at; n = 1 }
    last = at
    if (!best || n > best.days) best = { days: n, from, to: at }
  }
  return best
}

/** The day you got through the most: { at, ...totals, title }. */
function fullestDay(events) {
  const days = new Map()
  for (const e of events) { const k = dayKey(e.at); if (!days.has(k)) days.set(k, []); days.get(k).push(e) }
  let best = null
  for (const [k, list] of days) {
    const units = list.reduce((n, e) => n + unitsOf(e), 0)
    if (units > (best?.units || 1)) best = { units, at: new Date(`${k}T12:00:00`), list }
  }
  if (!best) return null
  const by = new Map()
  for (const e of best.list) { const k = `${e.realm}:${e.entryId}`; by.set(k, { e, n: (by.get(k)?.n || 0) + unitsOf(e) }) }
  const lead = [...by.values()].sort((a, b) => b.n - a.n)[0].e
  return { ...totals(best.list), at: best.at, units: best.units, lead }
}

/**
 * Everything the page shows of one year. `events` are that year's (newest
 * first), or null when they couldn't be read; `first`: when your history began.
 */
export function reviewOf({ lists, events, year, first }) {
  const entries = REALM_KEYS.flatMap(realm => (lists[realm] || []).map(e => ({ ...e, realm })))
  const days = new Map((events ? companions(events) : []).map(t => [t.key, t]))
  const spent = e => days.get(`${e.realm}:${e._id}`)?.days || 0
  const best = (a, b) => scoreOf(b) - scoreOf(a) || spent(b) - spent(a) || doneAt(b) - doneAt(a)
  const inYear = y => entries.filter(e => doneAt(e)?.getFullYear() === y).sort((a, b) => doneAt(a) - doneAt(b))
  const addedIn = y => entries.filter(e => yearOf(e.createdAt) === y)
  const finished = inYear(year), added = addedIn(year), before = inYear(year - 1), addedBefore = addedIn(year - 1)

  const genres = new Map()
  for (const e of finished) for (const g of e.genres || []) genres.set(g, (genres.get(g) || 0) + 1)
  const months = Array.from({ length: 12 }, (_, n) => ({ n, titles: finished.filter(e => doneAt(e).getMonth() === n).sort(best) }))
  const [busiest, runnerUp] = [...months].sort((a, b) => b.titles.length - a.titles.length)
  // What you logged that year. A history that began later, or couldn't be read,
  // knows only a part of it: then at least what the titles you finished hold
  const whole = !!events && !!first && new Date(first) <= new Date(year, 0, 2)
  const unitsIn = (k, done) => {
    const logged = totals((events || []).filter(e => e.realm === k))[REALM_META[k].unit]
    return whole ? logged : Math.max(logged, done.reduce((n, e) => n + (isFilm(e) ? 0 : totalOf(e)), 0))
  }
  const realms = Object.fromEntries(REALM_KEYS.map(k => {
    const done = finished.filter(e => e.realm === k)
    return [k, { finished: done.length, added: added.filter(e => e.realm === k).length, mean: mean(done), units: unitsIn(k, done) }]
  }))
  const all = unit => REALM_KEYS.filter(k => REALM_META[k].unit === unit).reduce((n, k) => n + realms[k].units, 0)
  const units = { episodes: all('episodes'), chapters: all('chapters') }

  return {
    finished, added, months, realms, units,
    busiest: busiest.titles.length > Math.max(1, runnerUp.titles.length) ? busiest : null, // none when months tie
    films: finished.filter(isFilm).length,
    mean: mean(finished),
    best: finished.filter(scoreOf).sort(best).slice(0, 7),
    genres: [...genres].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, 6),
    activeDays: events ? new Set(events.map(e => dayKey(e.at))).size : null,
    beside: before.length || addedBefore.length ? { finished: before.length, added: addedBefore.length, mean: mean(before) } : null,
    moments: momentsOf({ finished, events, days }),
  }
}

/**
 * The year's story in up to seven moments, in the order they happened:
 * { key, at, until, title: entry or event, ...what each needs for its words }.
 */
function momentsOf({ finished, events, days }) {
  const out = [], n = finished.length
  if (n) out.push({ key: 'first', at: doneAt(finished[0]), title: finished[0] })
  if (n > 1) out.push({ key: 'last', at: doneAt(finished[n - 1]), title: finished[n - 1] })
  const mark = [100, 50, 25, 10].find(m => m < n)
  if (mark) out.push({ key: 'mark', n: mark, at: doneAt(finished[mark - 1]), title: finished[mark - 1] })
  const roads = finished.map(e => ({ e, days: e.dateStarted ? Math.round((doneAt(e) - calendarDate(e.dateStarted)) / DAY) + 1 : 0 })).sort((a, b) => b.days - a.days)
  if (roads[0]?.days >= 30) out.push({ key: 'road', at: doneAt(roads[0].e), title: roads[0].e, days: roads[0].days })
  if (events?.length) {
    const run = longestRun(events), full = fullestDay(events), friend = [...days.values()][0]
    if (run?.days > 2) out.push({ key: 'run', at: run.from, until: run.to, days: run.days })
    if (full?.units > 3) out.push({ ...full, key: 'full', title: full.lead })
    if (friend?.days > 3) out.push({ key: 'friend', at: new Date(friend.first), until: new Date(friend.last), title: friend, days: friend.days })
  }
  return out.sort((a, b) => a.at - b.at)
}
