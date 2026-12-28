// One search-matching brain for the whole app: AniList and TMDB results are
// re-ranked by how well their titles (every language and synonym) match what
// was typed, then by the service's own order and popularity. The same folding
// powers local filters (My List), so "pokemon" finds "Pokémon", "re zero"
// finds "Re:Zero", word order doesn't matter and small typos are forgiven.

const ORDINAL = /\b(\d+)(st|nd|rd|th)\b/g
const STOP = new Set(['on', 'in', 'to', 'with', 'for', 'at', 'is', 'my'])
const NOISE = new Set(['the', 'a', 'an', 'season', 'part', 'cour', 'tv', 'series', 'drama', 'movie', 'film', 'no', 'wa', 'ga', 'wo', 'of', 'and'])

/** Lowercase, no accents or punctuation, "&" → "and", "2nd" → "2". */
export function fold(s) {
  return String(s ?? '')
    // Strip Latin accents only, then recompose: Japanese voicing marks
    // (ガ → カ + ゛) and Korean syllables stay whole
    .normalize('NFKD').replace(/[\u0300-\u036f]/g, '').normalize('NFC')
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(ORDINAL, '$1')
    .replace(/['’`]/g, '')
    .replace(/[^\p{L}\p{M}\p{N}]+/gu, ' ')
    .trim()
}
const words = s => (s ? s.split(' ') : [])
const compact = s => s.replace(/ /g, '')

// Edit distance with an early exit once it exceeds `max`.
function editDistance(a, b, max = 3) {
  if (Math.abs(a.length - b.length) > max) return max + 1
  let prev = Array.from({ length: b.length + 1 }, (_, j) => j)
  for (let i = 1; i <= a.length; i++) {
    const cur = [i]
    let best = i
    for (let j = 1; j <= b.length; j++) {
      cur[j] = a[i - 1] === b[j - 1] ? prev[j - 1] : 1 + Math.min(prev[j], cur[j - 1], prev[j - 1])
      if (cur[j] < best) best = cur[j]
    }
    if (best > max) return max + 1
    prev = cur
  }
  return prev[b.length]
}
const tolerance = w => (w.length <= 3 ? 0 : w.length <= 6 ? 1 : 2)

/** 0–1000: how well one (already folded) title matches the folded query. */
function titleScore(q, t) {
  if (!q || !t) return 0
  if (t === q) return 1000
  const qc = compact(q)
  const tc = compact(t)
  if (tc === qc) return 960
  if (t.startsWith(q)) return 860 - Math.min(60, t.length - q.length)
  const qw = words(q)
  const tw = words(t)
  // Every typed word starts a title word (any order): "kimetsu yaiba"
  const prefixHits = qw.filter(w => tw.some(x => x.startsWith(w))).length
  if (prefixHits === qw.length) return 760 - Math.min(80, (tw.length - qw.length) * 8)
  if (tc.includes(qc) && qc.length >= 3) return 640
  // Initials: "aot" → "attack on titan", "fmab" → "fullmetal alchemist brotherhood"
  if (qw.length === 1 && qc.length >= 2 && qc.length <= 6) {
    const initials = tw.map(x => x[0]).join('')
    const initialsNoNoise = tw.filter(x => !NOISE.has(x) || x === tw[0]).map(x => x[0]).join('')
    if (initials === qc || initials.startsWith(qc) || initialsNoNoise === qc) return 600
  }
  // Typo-tolerant word matching
  let fuzzy = 0
  // "the" or "no" alone says nothing about a title
  const real = qw.filter(w => !NOISE.has(w))
  const told = real.length ? real : qw
  for (const w of told) {
    const tol = tolerance(w)
    if (tw.some(x => x.startsWith(w))) { fuzzy += 1; continue }
    if (tol && tw.some(x => editDistance(w, x, tol) <= tol || editDistance(w, x.slice(0, w.length), tol) <= tol)) fuzzy += 0.8
  }
  const ratio = fuzzy / told.length
  return ratio >= 0.5 ? Math.round(560 * ratio) : Math.round(200 * ratio)
}

/** Best match score of the query against any of the titles (0–1000). */
export function matchScore(query, titles) {
  const q = fold(query)
  let best = 0
  for (const t of titles || []) {
    const s = titleScore(q, fold(t))
    if (s > best) best = s
    if (best === 1000) break
  }
  return best
}

/** matchScore from which a title counts as matching what was typed. */
export const MATCH_MIN = 440

/** Local filter test (My List etc.): true when the titles match the query. */
export function matchesQuery(query, titles) {
  const q = fold(query)
  if (!q) return true
  return matchScore(q, titles) >= MATCH_MIN
}

/**
 * Re-rank service results. `titles(item)` lists every name of an item,
 * `popularity(item)` a number. The service's own order counts a little
 * (it already matched alternative titles we can't see), popularity breaks
 * near-ties, and strong title matches always come first. Optional
 * `altTitles(item)` lists secondary names, matched at ALT_WEIGHT.
 */
export function rankResults(query, items, { titles, altTitles, popularity = () => 0 } = {}) {
  const list = items || []
  const n = list.length
  if (n < 2 || !fold(query)) return list
  const pops = list.map(i => Math.max(0, Number(popularity(i)) || 0))
  const maxPop = Math.max(1, ...pops)
  return list
    .map((item, i) => {
      // Secondary names (AniList synonyms: fan abbreviations, other
      // languages) count, but a little less than the real titles, so an
      // obscure show whose synonym is "Demon Slayer" can't beat Demon Slayer
      const m = Math.max(matchScore(query, titles(item)), altTitles ? Math.round(matchScore(query, altTitles(item)) * ALT_WEIGHT) : 0)
      const order = ((n - i) / n) * 140
      const pop = Math.sqrt(pops[i] / maxPop) * 160
      return { item, s: m + order + pop, i }
    })
    .sort((a, b) => b.s - a.s || a.i - b.i)
    .map(x => x.item)
}

const ALT_WEIGHT = 0.8

/**
 * The Search page's order: what was most likely meant comes first. A title
 * that matches better leads, but a famous one overtakes an obscure one with a
 * slightly closer name ("attack" means Attack on Titan, not a film called
 * Attack), and titles in your own list get a nudge.
 *   names, altNames   arrays on the item; `floor` for matches the service made
 *                     on names we can't see ("goblin" finds Guardian)
 *   fame              how many people follow it
 *   place             its spot in the service's own order, 0 (first) to 1
 * Resolves [{ item, match }] best first.
 */
export function rankLikely(query, items, { owned = () => false, year = null } = {}) {
  const top = Math.log10(1 + Math.max(1, ...items.map(i => i.fame || 0)))
  return items
    .map((item, i) => {
      // "wonder woman 1984" may name the year it came out, or be the name itself
      const whole = year ? matchScore(`${query} ${year}`, item.names) : 0
      const match = Math.max(item.floor || 0, whole, matchScore(query, item.names), Math.round(matchScore(query, item.altNames) * ALT_WEIGHT))
      const fame = (Math.log10(1 + (item.fame || 0)) / top) ** 2 * 420
      return { item, match, i, s: match + fame + (1 - (item.place ?? 1)) * 90 + (owned(item) ? 50 : 0) + (year && (Number(item.year) === year || whole >= 800) ? 300 : 0) }
    })
    .sort((a, b) => b.s - a.s || a.i - b.i)
}

/** Looser forms of a query to retry with when the exact one finds nothing. */
export function queryVariants(query) {
  const raw = String(query ?? '').trim().replace(/\s+/g, ' ')
  const out = []
  const add = v => { v = v.trim(); if (v && v.toLowerCase() !== raw.toLowerCase() && !out.some(o => o.toLowerCase() === v.toLowerCase())) out.push(v) }
  const plain = fold(raw)
  add(plain)
  const kept = words(plain).filter(w => !NOISE.has(w) && !STOP.has(w) && !/^\d+$/.test(w))
  if (kept.length) add(kept.join(' '))
  if (kept.length > 2) add(kept.slice(0, 2).join(' '))
  if (kept.length > 1) add(kept.reduce((a, b) => (b.length > a.length ? b : a)))
  return out.slice(0, 3)
}

/**
 * Up to `max` terms to retry a service search with when the typed one
 * found nothing: the looser forms from queryVariants first (dropped words),
 * then each
 * remaining meaningful word on its own (longest first), so one mistyped
 * word ("solo levling") can't sink the whole search. The results are then
 * re-ranked against what was typed, which forgives the typo.
 */
export function fallbackTerms(query, max = 2) {
  // Services already ignore case and punctuation, so a retry that only
  // differs in those ("re:zero" → "re zero") would waste a request
  const base = fold(query)
  const out = []
  const add = v => { v = String(v || '').trim().toLowerCase(); if (v && fold(v) !== base && !out.includes(v)) out.push(v) }
  queryVariants(query).forEach(add)
  words(fold(query))
    .filter(w => w.length >= 3 && !NOISE.has(w) && !STOP.has(w) && !/^\d+$/.test(w))
    .sort((a, b) => b.length - a.length)
    .forEach(add)
  return out.slice(0, max)
}

/** Every name AniList knows for a media item: English, romaji, native and synonyms. */
export function anilistTitles(media) {
  const t = media?.title || {}
  return [t.english, t.romaji, t.native, ...(media?.synonyms || [])].filter(Boolean)
}

/** rankResults options for AniList media (synonyms count a little less). */
export const ANILIST_RANK = {
  titles: m => [m?.title?.english, m?.title?.romaji, m?.title?.native].filter(Boolean),
  altTitles: m => m?.synonyms || [],
  popularity: m => m?.popularity || 0,
}

/**
 * What a search service is sent: trimmed, single-spaced, lowercase and
 * without accents ("Pokémon" finds far more as "pokemon" on AniList).
 * Hangul and kana survive (NFC puts them back together).
 */
export function cleanSearchTerm(query) {
  return String(query ?? '')
    .normalize('NFKD').replace(/[\u0300-\u036f]/g, '').normalize('NFC')
    .trim().replace(/\s+/g, ' ').toLowerCase()
}

/**
 * Results found with a fallback term are a looser net: once at least one of
 * them matches what was typed, the ones that don't match it at all go.
 */
export function keepRelevant(query, items, titles) {
  const scored = (items || []).map(item => ({ item, s: matchScore(query, titles(item)) }))
  if (!scored.some(x => x.s >= MATCH_MIN)) return items || []
  return scored.filter(x => x.s >= 200).map(x => x.item)
}
