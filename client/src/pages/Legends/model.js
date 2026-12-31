// Everything the page says about people, worked out from your lists (`mine`,
// see useMine.js) and what TMDB knows of them (see people.js)
import { isoDay } from '../../utils/releaseDates'
import { realmOf } from './people'

export const count = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`
export const yearOf = t => Number(t.d.slice(0, 4)) || null
export const what = t => [t.film ? 'Film' : 'Series', yearOf(t)].filter(Boolean).join(' · ')
const FINISHED = 'Completed'

const EMPTY = { all: [], done: [], scored: 0, avg: 0, planned: [] }
const memo = new WeakMap()
/** One person and your lists: { all, done: best loved first, scored, avg, planned } with `my`, `status`, `realm` on each title. */
export function about(p, mine) {
  if (!p) return EMPTY
  if (!memo.has(mine)) memo.set(mine, new WeakMap())
  const seen = memo.get(mine)
  if (!seen.has(p)) {
    const all = p.titles.map(t => { const e = mine.get(t.k); return e ? { ...t, my: e.rating, status: e.status, realm: e.realm } : t })
    const done = all.filter(t => t.status === FINISHED).sort((a, b) => (b.my || 0) - (a.my || 0) || b.f - a.f)
    const scores = done.map(t => t.my).filter(Boolean)
    seen.set(p, { all, done, scored: scores.length, avg: scores.length ? scores.reduce((a, b) => a + b, 0) / scores.length : 0, planned: all.filter(t => /^Plan/.test(t.status || '')) })
  }
  return seen.get(p)
}

// Theirs, not a small part in someone else's
const leads = t => !!t.p && (t.film ? t.n <= 9 : t.ep >= 5)

/** Their best titles you haven't got yet. `kept`: ones just planned here, which stay in sight. */
export const nextFor = (p, mine, kept) => about(p, mine).all
  .filter(t => (!t.status || kept.has(t.k)) && leads(t) && t.d && t.d <= isoDay() && t.s >= 6.5 && t.v >= 8 && realmOf(t))
  .sort((a, b) => b.w - a.w).slice(0, 5)

/** Their films and series, first to newest: the best known, and all of yours. */
export const journeyOf = (p, mine) => {
  const { all } = about(p, mine)
  return [...new Set([...all.filter(leads).slice(0, 34), ...all.filter(t => t.status)])].filter(t => t.d).sort((a, b) => a.d.localeCompare(b.d))
}

/** Titles of several people with who is in them */
function byTitle(ids, get, keep) {
  const by = new Map()
  for (const id of ids) for (const t of get(id).all) {
    if (!keep(t)) continue
    if (!by.has(t.k)) by.set(t.k, { ...t, who: [] })
    by.get(t.k).who.push(id)
  }
  return [...by.values()]
}
/** Titles with two or more of them, most of them first, then what you've seen. */
export const together = (ids, get) => byTitle(ids, get, t => t.p && t.d && t.d <= isoDay() && (t.film || t.ep >= 2))
  .filter(t => t.who.length > 1)
  .sort((a, b) => b.who.length - a.who.length || !!b.my - !!a.my || (b.my || 0) - (a.my || 0) || b.w - a.w)
/** What is coming from them, soonest first; then what came out in the last half year. */
export function fresh(ids, get) {
  const today = isoDay(), since = isoDay(-183)
  const all = byTitle(ids, get, t => t.p && t.d >= since && (t.film ? t.n <= 9 : t.d > today || t.ep >= 4))
  const soon = all.filter(t => t.d > today).sort((a, b) => a.d.localeCompare(b.d)), out = all.filter(t => t.d <= today).sort((a, b) => b.d.localeCompare(a.d))
  return [...soon.slice(0, 5), ...out].slice(0, 5).map(t => ({ ...t, soon: t.d > today }))
}

const REGION = { Kdrama: 'Korean', Cdrama: 'Chinese', Jdrama: 'Japanese' }
/** Faces you keep meeting in titles you scored, for one region: ids, best first. credits: see Oracle/tasteCredits.js */
export function faces(entries, credits, region, taken) {
  const by = new Map()
  for (const e of entries) {
    if (!(e.rating > 0) || (e.__type === 'screen' ? 'English' : REGION[e.type]) !== region) continue
    for (const c of credits[`${e.__type}:${e.tmdbKind === 'movie' ? 'movie' : 'tv'}:${e.tmdbId}`]?.cast || []) by.set(c.id, (by.get(c.id) || 0) + Number(e.rating))
  }
  return [...by].filter(([id]) => !taken.has(id)).sort((a, b) => b[1] - a[1]).map(([id]) => id)
}

const local = d => new Date(`${d}T00:00`)
export const day = d => local(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
/** { days until it, turns, age, date }, or null when unknown or they have died */
export function birthday(p, now = local(isoDay())) {
  if (!p?.born || p.died) return null
  const [y, m, d] = p.born.split('-').map(Number)
  let next = new Date(now.getFullYear(), m - 1, d)
  if (next < now) next = new Date(now.getFullYear() + 1, m - 1, d)
  const days = Math.round((next - now) / 864e5), turns = next.getFullYear() - y
  return { days, turns, age: days ? turns - 1 : turns, date: new Date(2024, m - 1, d).toLocaleDateString('en-GB', { day: 'numeric', month: 'long' }) }
}
