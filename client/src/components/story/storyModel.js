// The Story map's rules, apart from drawing (no React here): what the parts
// are called, how far along you are and where the ship lies.
//
// A story: { name, origin, parts: [[part, or another version]], side: [part] }
// A part:  { key, id, realm, title, label, meta, cover, href, n, mins, out,
//            avail, ongoing, item, season }
// Your place in a part (`mine`): { s, at, n, hold }, s being
//   'f' finished, 'w' under way, 'p' planned, 'x' dropped, '' not in your list
import { notStarted } from '../featureTheme'

// ── Names ────────────────────────────────────────────────────────────────────
const plain = w => w.toLowerCase().normalize('NFKD').replace(/[^\p{L}\p{N}]+/gu, '')
const SEASON = /[\s:–-]*\b(?:(?:the )?(?:final|\d+(?:st|nd|rd|th)|first|second|third|fourth) season|season \d+|part \d+)\b.*$/i

/** What the whole story is called: its best known title, without "Season 2". */
export function storyName(titles) {
  const best = [...titles].sort((a, b) => a.film - b.film || b.popularity - a.popularity)[0]?.title || ''
  return best.replace(SEASON, '').trim() || best
}

/** A part's own name: "Demon Slayer: Swordsmith Village Arc" → "Swordsmith Village Arc". */
export function labelOf(title, name) {
  const words = title.split(/\s+/)
  const want = name.split(/\s+/).map(plain).filter(Boolean)
  let i = 0, k = 0
  while (i < words.length && k < want.length) {
    const w = plain(words[i])
    if (w && w !== want[k]) return title
    if (w) k++
    i++
  }
  if (k < want.length) return title
  const rest = words.slice(i).join(' ').replace(/^[\s:–—~-]+|[\s~]+$/g, '').replace(/^and the (?=\p{Lu})/u, '')
  if (!rest) return 'Season 1'
  // "Harry Potter and the Goblet of Fire" is known as "Goblet of Fire", but the
  // "0" of "Jujutsu Kaisen 0" means nothing on its own
  return /^\p{Ll}/u.test(rest) || rest.length < 3 ? title : rest
}

/** One name for two versions: "The Movie: Mugen Train" and "Mugen Train Arc" → "Mugen Train". */
export function sharedLabel(versions) {
  if (versions.length < 2) return versions[0].label
  const [a, b] = versions.map(v => v.label.split(/\s+/)), keys = b.map(plain)
  let best = []
  for (let i = 0; i < a.length; i++) for (let j = 0; j < b.length; j++) {
    let k = 0
    while (i + k < a.length && j + k < b.length && plain(a[i + k]) && plain(a[i + k]) === keys[j + k]) k++
    if (k > best.length) best = a.slice(i, i + k)
  }
  const words = best.join(' ')
  return words.length > 5 && !/^the \w+$/i.test(words) ? words : versions[0].label
}

/** The first part is "Season 1" only when the others carry the story's name too. */
export function nameParts(parts) {
  const shared = parts.flat().some(p => p.label !== p.title && p.label !== 'Season 1')
  return parts.map(p => p.map(x => (x.label === 'Season 1' && !(shared && p.length === 1) ? { ...x, label: x.title } : x)))
}

// ── Your place ───────────────────────────────────────────────────────────────
const NONE = { s: '', at: 0, n: null }
const num = v => Number(v) || 0
// Not begun: planned, or put aside, which `said` tells; `off`: one you won't go to
const waiting = ({ status }) => (status === 'Undecided' ? { s: 'p', said: 'Undecided' } : status === 'Not Interested' ? { s: 'x', said: 'Not interested', off: true } : { s: 'p' })

/** Your place in a title of its own (everything but a show's seasons). */
export function placeOf(part, entry) {
  if (!entry) return { ...NONE, n: part.n }
  const count = entry.episodes || entry.chapters
  const n = part.n || num(count?.total) || null
  const at = num(count?.current)
  if (entry.status === 'Completed') return { s: 'f', at: n || at, n }
  if (entry.status === 'Dropped') return { s: 'x', at, n }
  if (notStarted(entry.status)) return { ...waiting(entry), at, n }
  return { s: 'w', at, n, hold: entry.status === 'On Hold' }
}

/** Your place in each season of a show, which is one entry in your list. */
export function placeSeasons(seasons, entry) {
  const blank = seasons.map(p => ({ ...NONE, n: p.n }))
  if (!entry) return blank
  const last = seasons.at(-1).season
  const tracked = Math.min(num(entry.season?.current), last)
  const at = num(entry.episodes?.current)
  if (notStarted(entry.status)) return blank.map(p => ({ ...p, ...waiting(entry) }))
  if (entry.status === 'Completed') {
    // The seasons that were out when you finished
    const upTo = Math.max(tracked, num(entry.season?.total)) || last
    return seasons.map((p, i) => (p.season <= upTo && p.out ? { s: 'f', at: p.n || 0, n: p.n } : blank[i]))
  }
  const now = entry.status === 'Dropped' ? 'x' : 'w'
  let before = 0, open = false
  const out = seasons.map((p, i) => {
    const n = p.n || (p.season === tracked ? num(entry.episodes?.total) || null : null)
    // With no season set, your episodes count across the whole show
    const seen = tracked ? (p.season < tracked ? n || 0 : p.season === tracked ? at : 0) : Math.max(0, Math.min(n || Infinity, at - before))
    before += n || 0
    const done = tracked && p.season < tracked ? true : !!n && seen >= n
    if (done) return { s: 'f', at: n || seen, n }
    if (open || !p.out) return blank[i]
    open = true
    return { s: now, at: seen, n, hold: entry.status === 'On Hold' }
  })
  return out
}

/** One state for a place that may hold two versions of the same part. */
const stateOf = places => ['f', 'w', 'p', 'x'].find(s => places.some(m => m.s === s)) || ''
const isOff = places => stateOf(places) === 'x' && places.some(m => m.off)
const reached = s => s === 'f' || s === 'w'

/**
 * Where you are: { states, here (the part you're on or that comes next, else
 * the last you reached; never one marked Not Interested if another is left),
 * done, missing (parts not in your list), passed (parts skipped) }.
 */
export function progressOf(places) {
  const states = places.map(stateOf), off = places.map(isOff)
  const last = Math.max(-1, ...states.map((s, i) => (reached(s) ? i : -1)))
  let here = states.indexOf('w')
  // The next one after the furthest you have been; a skipped part waits
  if (here < 0) here = states.findIndex((s, i) => i > last && s !== 'f' && !off[i])
  if (here < 0) here = states.findIndex((s, i) => s !== 'f' && !off[i])
  return {
    states,
    here: here < 0 ? Math.max(0, last) : here,
    done: states.filter(s => s === 'f').length,
    missing: states.flatMap((s, i) => (s ? [] : [i])),
    passed: states.flatMap((s, i) => (!reached(s) && !off[i] && i < last ? [i] : [])),
  }
}

/** How much is left: { minutes } or, for manga, { units }; null when unknown. */
export function leftOf(parts, places) {
  let minutes = 0, units = 0, timed = true
  parts.forEach((versions, i) => {
    if (stateOf(places[i]) === 'f' || isOff(places[i])) return
    const k = Math.max(0, places[i].findIndex(m => m.s))
    const part = versions[k], mine = places[i][k]
    if (!part.out) return
    const left = Math.max(0, (mine.n || 0) - mine.at)
    units += left
    // One part of unknown length, and the sum would promise too little
    if (!part.mins || !mine.n) timed = false
    minutes += left * part.mins
  })
  return parts[0]?.[0].realm === 'manga' ? (units ? { units } : null) : timed && minutes ? { minutes } : null
}

/** "About 14 hours to the end." */
export function leftText(left) {
  if (!left) return ''
  if (left.units) return `About ${Math.round(left.units)} chapters to the end.`
  const hours = Math.round(left.minutes / 60)
  return hours < 2 ? (left.minutes < 75 ? 'About an hour to the end.' : 'About 2 hours to the end.') : `About ${hours} hours to the end.`
}

// ── Dates ────────────────────────────────────────────────────────────────────
export const today = (d = new Date()) => [d.getFullYear(), d.getMonth() + 1, d.getDate()].map(n => String(n).padStart(2, '0')).join('-')
