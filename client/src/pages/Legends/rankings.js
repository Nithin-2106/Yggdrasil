// Past rankings. A list's past is [{ d: 'YYYY-MM-DD', ids }], how it stood
// after each day it changed, oldest first; ids has a gap (null) for an empty seat.
import { count } from './model'

export const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
export const monthName = m => `${MONTHS[Number(m.slice(5)) - 1]} ${m.slice(0, 4)}`

/** The seats of a list as they are now, for the end of its past */
export const seatsOf = entries => Array.from({ length: Math.max(0, ...entries.map(e => e.position)) }, (_, i) => entries.find(e => e.position === i + 1)?.tmdbId ?? null)
/** The past with today's order at its end, should it have changed since it was read */
export const withNow = (past, ids, today) => (past.length ? past.at(-1).ids.join() === ids.join() : !ids.length) ? past : [...past.filter(s => s.d < today), { d: today, ids }]

/** Every month from the first one kept to this one: ['2026-12', …] */
export function monthsOf(past, today) {
  const out = [], end = today.slice(0, 7)
  let [y, m] = past[0].d.split('-').map(Number)
  for (let k = past[0].d.slice(0, 7); k < end; k = `${y}-${String(m).padStart(2, '0')}`) { out.push(k); m++; if (m > 12) { m = 1; y++ } }
  return [...out, end]
}

const NEWS = 8
/** How a list stood at the end of a month, and what changed in it. */
export function month(past, m, name) {
  const now = past.filter(s => s.d <= `${m}-31`).at(-1), before = past.filter(s => s.d < `${m}-01`).at(-1), news = []
  if (!before) news.push('Your first list was saved')
  else {
    const a = before.ids, b = now.ids
    if (a[0] !== b[0] && b[0]) news.push(`${name(b[0])} took the first seat${a[0] ? ` from ${name(a[0])}` : ''}`)
    b.forEach((i, n) => { if (i && n && !a.includes(i)) news.push(`${name(i)} joined at No. ${n + 1}`) })
    a.forEach(i => { if (i && !b.includes(i)) news.push(`${name(i)} left the list`) })
    b.forEach((i, n) => { const w = a.indexOf(i); if (i && n && w > -1 && w !== n) news.push(`${name(i)} moved from No. ${w + 1} to No. ${n + 1}`) })
  }
  return { ids: now?.ids || [], news: news.slice(0, NEWS) }
}

const at = d => new Date(`${d}T00:00`)
const span = (a, b) => Math.max(1, Math.round((at(b) - at(a)) / 864e5))
export const long = n => (n < 45 ? count(n, 'day') : n < 700 ? count(Math.round(n / 30.4), 'month') : `${(n / 365.25).toFixed(1)} years`)
const short = (d, today) => at(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', ...(d.slice(0, 4) !== today.slice(0, 4) && { year: 'numeric' }) })

/** One person's places over time; place 0 is off the list. */
export function story(past, id, today) {
  const out = []
  past.forEach((s, i) => {
    const place = s.ids.indexOf(id) + 1, to = past[i + 1]?.d || (today > s.d ? today : s.d), last = out.at(-1)
    if (last && last.place === place) last.to = to
    else out.push({ place, from: s.d, to })
  })
  return out.map((s, i) => { const now = i === out.length - 1; return { ...s, now, days: span(s.from, s.to), text: `${short(s.from, today)} – ${now ? 'now' : short(s.to, today)}` } })
}
/** Everyone who held the first seat, longest first. */
export const firsts = (past, today) => [...new Set(past.map(s => s.ids[0]).filter(Boolean))].map(id => {
  const runs = story(past, id, today).filter(s => s.place === 1)
  return { id, days: runs.reduce((n, r) => n + r.days, 0), now: runs.at(-1).now, text: runs.slice(-3).map(r => r.text).join(', ') }
}).sort((a, b) => b.days - a.days)
/** Everyone who was in it and isn't now, the last to leave first. */
export const gone = (past, today) => [...new Set(past.flatMap(s => s.ids).filter(Boolean))].filter(i => !past.at(-1).ids.includes(i)).map(id => {
  const on = story(past, id, today).filter(x => x.place)
  return { id, best: Math.min(...on.map(x => x.place)), last: on.at(-1).to }
}).sort((a, b) => b.last.localeCompare(a.last))
