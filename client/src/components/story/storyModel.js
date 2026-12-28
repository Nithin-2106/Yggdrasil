// The Story map's rules, apart from drawing (no React here): what the parts
// are called, how far along you are, where the ship lies and what the next
// step changes in your list.
//
// A story: { name, origin, parts: [[part, or another version]], side: [part] }
// A part:  { key, id, realm, title, label, meta, cover, href, n, mins, out,
//            avail, ongoing, item, season }
// Your place in a part (`mine`): { s, at, n, hold }, s being
//   'f' finished, 'w' under way, 'p' planned, 'x' dropped, '' not in your list
import { REALM_META } from '../featureTheme'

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

/** Your place in a title of its own (everything but a show's seasons). */
export function placeOf(part, entry) {
  if (!entry) return { ...NONE, n: part.n }
  const count = entry.episodes || entry.chapters
  const n = part.n || num(count?.total) || null
  const at = num(count?.current)
  const meta = REALM_META[part.realm]
  if (entry.status === 'Completed') return { s: 'f', at: n || at, n }
  if (entry.status === 'Dropped') return { s: 'x', at, n }
  if (entry.status === meta.plan) return { s: 'p', at, n }
  return { s: 'w', at, n, hold: entry.status === 'On Hold' }
}

/** Your place in each season of a show, which is one entry in your list. */
export function placeSeasons(seasons, entry) {
  const blank = seasons.map(p => ({ ...NONE, n: p.n }))
  if (!entry) return blank
  const last = seasons.at(-1).season
  const tracked = Math.min(num(entry.season?.current), last)
  const at = num(entry.episodes?.current)
  if (entry.status.startsWith('Plan')) return blank.map(p => ({ ...p, s: 'p' }))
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
const reached = s => s === 'f' || s === 'w'

/**
 * Where you are: { states, here (the part you're on or that comes next),
 * done, missing (parts not in your list), passed (parts skipped) }.
 */
export function progressOf(places) {
  const states = places.map(stateOf)
  const last = Math.max(-1, ...states.map((s, i) => (reached(s) ? i : -1)))
  let here = states.indexOf('w')
  // The next one after the furthest you have been; a skipped part waits
  if (here < 0) here = states.findIndex((s, i) => i > last && s !== 'f')
  if (here < 0) here = states.findIndex(s => s !== 'f')
  return {
    states,
    here: here < 0 ? states.length - 1 : here,
    done: states.filter(s => s === 'f').length,
    missing: states.flatMap((s, i) => (s ? [] : [i])),
    passed: states.flatMap((s, i) => (!reached(s) && i < last ? [i] : [])),
  }
}

/** How much is left: { minutes } or, for manga, { units }; null when unknown. */
export function leftOf(parts, places) {
  let minutes = 0, units = 0, timed = true
  parts.forEach((versions, i) => {
    if (stateOf(places[i]) === 'f') return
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

// ── What a step changes ──────────────────────────────────────────────────────
export const today = (d = new Date()) => [d.getFullYear(), d.getMonth() + 1, d.getDate()].map(n => String(n).padStart(2, '0')).join('-')

const counterKey = part => (part.realm === 'manga' ? 'chapters' : 'episodes')
const finishing = entry => ({ status: 'Completed', dateCompleted: entry?.dateCompleted || today(), dateStarted: entry?.dateStarted || today() })

/** The number the next step reaches: after chapter 45.5 comes 46. */
export const nextUnit = mine => Math.floor(mine.at) + 1

/**
 * The change to your entry when you've watched one more. `ends`: this is the
 * last part of an entry that holds several (a show's last season).
 */
export function stepPatch(part, mine, entry, { ends = true, seasons = null } = {}) {
  const next = nextUnit(mine)
  const over = !!mine.n && next >= mine.n && !part.ongoing && ends
  const going = over ? finishing(entry) : { status: REALM_META[part.realm].active, dateStarted: entry.dateStarted || today() }
  if (part.season == null) return { ...going, [counterKey(part)]: { current: next, total: mine.n } }
  const tracked = num(entry.season?.current)
  // Counting across the whole show: keep counting that way
  if (!tracked && num(entry.episodes?.current) > 0) return { ...going, episodes: { current: num(entry.episodes.current) + 1, total: entry.episodes.total ?? null } }
  return { ...going, season: { current: part.season, total: seasons }, episodes: { current: next, total: mine.n } }
}

/** …when you set out on a part, or (whole) have seen all of it. */
export function beginPatch(part, entry, { whole = false, seasons = null } = {}) {
  // Without a count of its own, the total you typed stays
  const n = part.n ?? (part.season == null ? entry?.[counterKey(part)]?.total : null) ?? null
  const count = { current: whole ? n || 0 : 0, total: n }
  const season = part.season == null ? {} : { season: { current: part.season, total: seasons } }
  if (whole) return { ...finishing(entry), [counterKey(part)]: count }
  // Picking a dropped title up again keeps your place in it (one with no
  // season marked is counted across the whole show)
  const tracked = num(entry?.season?.current)
  const resume = num(entry?.[counterKey(part)]?.current) > 0 && (part.season == null || !tracked || tracked === part.season)
  return { status: REALM_META[part.realm].active, dateStarted: entry?.dateStarted || today(),
    ...(entry?.dateCompleted ? { dateCompleted: null } : {}),
    ...(resume ? {} : { ...season, [counterKey(part)]: count }) }
}

/** What puts an entry back as it was before `patch`. */
export const undoPatch = (entry, patch) => Object.fromEntries(Object.keys(patch).map(k => [k, entry[k] ?? (k === 'season' ? { current: null, total: null } : null)]))
