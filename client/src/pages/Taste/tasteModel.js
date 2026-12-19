// The Taste profile's numbers and sentences, kept free of React and the
// network so they can be tested. Everything here is built from the user's
// own list entries plus, where loaded, each title's credits and community
// score (see tasteCredits.js). Sentences are templates filled with these
// numbers: nothing is said that the data doesn't show.
import { GENRES as TMDB_GENRES } from '../Midgard/midgardData'

export const REALM_KEYS = ['anime', 'manga', 'drama']
export const REALM_NAME = { anime: 'Alfheim', manga: 'Valhalla', drama: 'Midgard' }
const REALM_PATH = { anime: '/alfheim', manga: '/valhalla', drama: '/midgard' }

// Bayesian weighting: a creator's average is pulled toward your overall
// average by this many "phantom" titles, so two 10s don't beat twelve 9s.
export const PRIOR_WEIGHT = 2
export const MIN_TITLES = 2
export const MIN_RATED = 3

// ── basics ──────────────────────────────────────────────────────────────────
export const ratingOf = e => {
  const r = Number(e?.rating)
  return Number.isFinite(r) && r > 0 ? r : null
}
export const repeatsOf = e => Number((e?.__type === 'manga' ? e.rereadCount : e?.rewatchCount) || 0) || 0
export const isFilm = e => e?.format === 'Movie' || e?.tmdbKind === 'movie'

export function mean(xs) {
  return xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0
}
/** (sum + m·prior) / (n + m) */
export function bayes(sum, n, prior, m = PRIOR_WEIGHT) {
  return (sum + m * prior) / (n + m)
}
/** One decimal, dropping a trailing ".0": 8 → "8", 8.25 → "8.3". */
export function fmtScore(x) {
  const r = Math.round(x * 10) / 10
  return Number.isInteger(r) ? String(r) : r.toFixed(1)
}
export const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`
export const capitalise = s => (s ? s[0].toUpperCase() + s.slice(1) : s)
/** "a", "a and b", "a, b and c" */
export function listJoin(xs) {
  if (xs.length < 2) return xs.join('')
  return `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}`
}

/** The lists for a realm switch value ('all' or one realm), tagged with __type. */
export function entriesFor(data, realm) {
  const types = realm === 'all' ? REALM_KEYS : [realm]
  return types.flatMap(t => (Array.isArray(data?.[t]) ? data[t] : []).map(e => ({ ...e, __type: t })))
}

/** The key a title's credits are stored under. */
export function creditKey(e) {
  if (!e) return null
  if (e.__type === 'drama') return e.tmdbId ? `drama:${e.tmdbKind === 'movie' ? 'movie' : 'tv'}:${e.tmdbId}` : null
  return e.anilistId ? `${e.__type}:${e.anilistId}` : null
}

/**
 * Groups rated entries by one or more keys each. `keysOf(e)` returns
 * [{ key, label, ...extra }]. Returns rows with n, avg, weighted (Bayesian
 * toward `prior`) and the entries, best first; rows under `min` are dropped.
 */
export function rankGroups(entries, keysOf, { prior, min = MIN_TITLES, m = PRIOR_WEIGHT } = {}) {
  const map = new Map()
  for (const e of entries) {
    const r = ratingOf(e)
    if (r == null) continue
    const seen = new Set()
    for (const k of keysOf(e) || []) {
      if (!k || k.key == null || seen.has(k.key)) continue
      seen.add(k.key)
      let g = map.get(k.key)
      if (!g) { g = { ...k, n: 0, sum: 0, entries: [] }; map.set(k.key, g) }
      g.n++; g.sum += r; g.entries.push(e)
    }
  }
  const p = prior ?? mean(entries.map(ratingOf).filter(x => x != null))
  return [...map.values()]
    .filter(g => g.n >= min)
    .map(g => ({ ...g, avg: g.sum / g.n, weighted: bayes(g.sum, g.n, p, m) }))
    .sort((a, b) => b.weighted - a.weighted || b.n - a.n || String(a.label).localeCompare(String(b.label)))
}

/** The overall picture for a set of entries. */
export function overview(entries) {
  const rated = entries.filter(e => ratingOf(e) != null)
  return { rated, n: rated.length, mean: mean(rated.map(ratingOf)), enough: rated.length >= MIN_RATED }
}

// ── creators ────────────────────────────────────────────────────────────────
const PERSON_PATH = { anime: '/alfheim', manga: '/valhalla', drama: '/midgard' }
export function personHref(realm, id) {
  if (id == null || !PERSON_PATH[realm]) return null
  return `${PERSON_PATH[realm]}?page=Person&id=${encodeURIComponent(id)}`
}

/**
 * Creators ranked by your Bayesian-weighted score, in three groups:
 * studios (anime), makers (directors, writers, authors, artists) and cast
 * (lead actors in dramas). `credits` maps creditKey → record (see
 * tasteCredits.js). Only titles you rated count; at least MIN_TITLES each.
 */
export function creatorRanks(entries, credits, { prior, limit = 6 } = {}) {
  const p = prior ?? overview(entries).mean
  const get = e => credits?.[creditKey(e)] || null
  const src = e => (e.__type === 'drama' ? 'tmdb' : 'al')
  const studios = rankGroups(entries, e => (get(e)?.studios || []).map(s => ({
    key: `studio:${s.id}`, label: s.name, id: s.id, kind: 'studio',
  })), { prior: p })
  const people = (field) => rankGroups(entries, e => (get(e)?.[field] || []).map(x => ({
    // Same AniList staff id in anime and manga is the same person
    key: `${src(e)}:${x.id}`, label: x.name, id: x.id, realm: e.__type, kind: field,
  })), { prior: p })
  const withRoles = (rows, field) => rows.map(r => {
    const roles = new Map()
    for (const e of r.entries) {
      const hit = (get(e)?.[field] || []).find(x => `${src(e)}:${x.id}` === r.key)
      const role = hit?.role
      if (role) roles.set(role, (roles.get(role) || 0) + 1)
    }
    const role = [...roles.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] || null
    return { ...r, role, href: personHref(r.realm, r.id) }
  })
  return {
    studios: studios.slice(0, limit),
    makers: withRoles(people('people'), 'people').slice(0, limit),
    cast: withRoles(people('cast'), 'cast').slice(0, limit),
  }
}

/** Has any rated entry got credits loaded? */
export function creditCoverage(entries, credits) {
  const rated = entries.filter(e => ratingOf(e) != null)
  const have = rated.filter(e => credits?.[creditKey(e)]).length
  return { rated: rated.length, have }
}

// ── you vs. the crowd ───────────────────────────────────────────────────────
export const HOT_TAKE = 1.5

/** Your score beside the community's (AniList average / TMDB vote average). */
export function crowdModel(entries, credits, { minGenre = 3 } = {}) {
  const pairs = []
  for (const e of entries) {
    const you = ratingOf(e)
    const crowd = credits?.[creditKey(e)]?.crowd
    if (you == null || crowd == null || !Number.isFinite(crowd)) continue
    pairs.push({ e, you, crowd, diff: you - crowd })
  }
  const n = pairs.length
  if (n < MIN_RATED) return { n, ready: false, pairs }
  const offset = mean(pairs.map(p => p.diff))
  const above = pairs.filter(p => p.diff >= HOT_TAKE).sort((a, b) => b.diff - a.diff)
  const below = pairs.filter(p => p.diff <= -HOT_TAKE).sort((a, b) => a.diff - b.diff)
  const agree = pairs.filter(p => Math.abs(p.diff) <= 1).length / n
  const g = new Map()
  for (const p of pairs) for (const name of p.e.genres || []) {
    const r = g.get(name) || { genre: name, diffs: [] }
    r.diffs.push(p.diff); g.set(name, r)
  }
  const byGenre = [...g.values()]
    .filter(r => r.diffs.length >= minGenre)
    .map(r => ({ genre: r.genre, n: r.diffs.length, offset: mean(r.diffs) }))
    .filter(r => Math.abs(r.offset - offset) >= 0.4)
    .sort((a, b) => Math.abs(b.offset - offset) - Math.abs(a.offset - offset))
  return { n, ready: true, pairs, offset, above, below, agree, byGenre }
}

/** 'kinder', 'harder' or 'even': the same call for the headline and the panel. */
export function crowdLean(offset) {
  const r = Math.round(offset * 10) / 10
  return r >= 0.3 ? 'kinder' : r <= -0.3 ? 'harder' : 'even'
}
export function crowdSentence(offset) {
  const d = Math.abs(offset)
  if (crowdLean(offset) === 'even') return 'You score right in step with the crowd.'
  return offset > 0
    ? `You score ${fmtScore(d)} higher than the crowd on average: generous with your praise.`
    : `You score ${fmtScore(d)} lower than the crowd on average: a tough critic.`
}
export function genreCrowdSentence(row) {
  if (Math.abs(row.offset) < 0.25) return `${row.genre}: right with the crowd across ${plural(row.n, 'title')}.`
  return `${row.genre}: ${fmtScore(Math.abs(row.offset))} ${row.offset > 0 ? 'above' : 'below'} the crowd across ${plural(row.n, 'title')}.`
}

// ── sweet spot ──────────────────────────────────────────────────────────────
const LENGTH_BANDS = {
  anime: [
    { max: 13, label: 'short anime (up to 13 episodes)' },
    { max: 26, label: 'two-cour anime (14 to 26 episodes)' },
    { max: 60, label: 'long-running anime (27 to 60 episodes)' },
    { max: Infinity, label: 'marathon anime (61+ episodes)' },
  ],
  manga: [
    { max: 50, label: 'short reads (up to 50 chapters)' },
    { max: 150, label: 'mid-length reads (51 to 150 chapters)' },
    { max: 400, label: 'long reads (151 to 400 chapters)' },
    { max: Infinity, label: 'marathon reads (400+ chapters)' },
  ],
  drama: [
    { max: 12, label: 'short dramas (up to 12 episodes)' },
    { max: 20, label: 'standard dramas (13 to 20 episodes)' },
    { max: 40, label: 'long dramas (21 to 40 episodes)' },
    { max: Infinity, label: 'marathon dramas (41+ episodes)' },
  ],
}
/** The length band of a series (films have none). */
export function lengthBand(e) {
  if (isFilm(e)) return null
  const unit = e.__type === 'manga' ? e.chapters : e.episodes
  const done = String(e.status || '').toLowerCase() === 'completed'
  const total = Number(unit?.total) || (done ? Number(unit?.current) : 0) || 0
  const bands = LENGTH_BANDS[e.__type]
  if (!total || !bands) return null
  const b = bands.find(x => total <= x.max)
  return { key: `${e.__type}:${b.max}`, label: b.label }
}
export function eraOf(e, now = new Date()) {
  const y = Number(e.year)
  if (!Number.isInteger(y) || y < 1900 || y > now.getFullYear() + 3) return null
  const d = Math.floor(y / 10) * 10
  return { key: d, label: `${d}s` }
}
export function formatOf(e) {
  if (e.__type === 'anime') {
    const f = e.format || 'Series'
    const label = f === 'Movie' ? 'anime films' : f === 'Series' ? 'anime series' : f === 'OVA' ? 'OVAs' : f === 'Special' ? 'anime specials' : `anime ${String(f).toLowerCase()}s`
    return { key: `anime:${f}`, label }
  }
  if (e.__type === 'drama') return isFilm(e) ? { key: 'drama:movie', label: 'live-action films' } : { key: 'drama:tv', label: 'drama series' }
  return null // manga's kind is its country, under origin
}
const COUNTRY = { JP: 'Japan', KR: 'Korea', CN: 'China', TW: 'Taiwan', HK: 'Hong Kong', TH: 'Thailand', PH: 'the Philippines', US: 'the US', GB: 'the UK' }
const TYPE_COUNTRY = { Manga: 'JP', Manhwa: 'KR', Manhua: 'CN', Kdrama: 'KR', Cdrama: 'CN', Jdrama: 'JP', Thai: 'TH', Tdrama: 'TH' }
export function originOf(e) {
  if (e.__type === 'anime') return null // nearly always Japan: says nothing
  const code = String(e.country || TYPE_COUNTRY[e.type] || '').toUpperCase()
  if (!code) return null
  return { key: code, label: COUNTRY[code] || code }
}

const SPOT_DIMS = [
  { key: 'length', title: 'Length', of: lengthBand, say: (b, p) => `Your sweet spot is ${b.label}: ${fmtScore(b.avg)} on average across ${plural(b.n, 'title')}, against ${fmtScore(p)} overall.` },
  { key: 'era', title: 'Era', of: e => eraOf(e), say: b => `The ${b.label} suit you best: ${fmtScore(b.avg)} across ${plural(b.n, 'title')}.` },
  { key: 'format', title: 'Format', of: formatOf, say: b => `${capitalise(b.label)} land best with you, at ${fmtScore(b.avg)} across ${plural(b.n, 'title')}.` },
  { key: 'origin', title: 'Origin', of: originOf, say: b => `Stories from ${b.label} score highest with you: ${fmtScore(b.avg)} across ${plural(b.n, 'title')}.` },
]
/**
 * For each dimension (length, era, format, origin): the groups by your
 * average and, when two or more groups have enough titles to compare, the
 * best one in a sentence.
 */
export function sweetSpots(entries, { prior } = {}) {
  const p = prior ?? overview(entries).mean
  return SPOT_DIMS.map(d => {
    const rows = rankGroups(entries, e => [d.of(e)], { prior: p })
    const best = rows.length >= 2 ? rows[0] : null
    return { key: d.key, title: d.title, rows, best, sentence: best ? d.say(best, p) : null }
  })
}

// ── comfort ─────────────────────────────────────────────────────────────────
const normTag = t => String(t || '').trim().toLowerCase().replace(/\s+/g, ' ')
/** Titles you went back to, and the tags you score highest. */
export function comfortModel(entries, { prior } = {}) {
  const p = prior ?? overview(entries).mean
  const rewatched = entries
    .filter(e => repeatsOf(e) > 0)
    .sort((a, b) => repeatsOf(b) - repeatsOf(a) || (ratingOf(b) || 0) - (ratingOf(a) || 0))
  const tags = rankGroups(entries, e => (e.customTags || []).map(t => {
    const k = normTag(t)
    return k ? { key: k, label: k } : null
  }), { prior: p }).filter(t => t.avg >= p)
  const tagged = entries.some(e => (e.customTags || []).some(t => normTag(t)))
  return { rewatched, tags, tagged }
}
export function tagSentence(t) {
  return `When you tag something #${t.label}, you rate it ${fmtScore(t.avg)} on average (${plural(t.n, 'title')}).`
}

// ── blind spots ─────────────────────────────────────────────────────────────
// AniList's genre names that Alfheim's and Valhalla's Browse accept
const ANILIST_GENRES = new Set([
  'Action', 'Adventure', 'Comedy', 'Drama', 'Ecchi', 'Fantasy', 'Horror', 'Mahou Shoujo', 'Mecha',
  'Music', 'Mystery', 'Psychological', 'Romance', 'Sci-Fi', 'Slice of Life', 'Sports', 'Supernatural', 'Thriller',
])

/** Browse that genre in its realm, or null when Browse has no such filter. */
export function browseHref(realm, genre) {
  if (realm === 'anime') return ANILIST_GENRES.has(genre) ? `/alfheim?page=Browse&genre=${encodeURIComponent(genre)}` : null
  if (realm === 'manga') return ANILIST_GENRES.has(genre) ? `/valhalla?page=Browse&genres=${encodeURIComponent(genre)}` : null
  if (realm === 'drama') {
    const tv = TMDB_GENRES.tv.find(g => g.label === genre)
    if (tv) return `/midgard?page=Browse&genre=${tv.id}`
    const film = TMDB_GENRES.movie.find(g => g.label === genre)
    if (film) return `/midgard?page=Browse&kind=movie&genre=${film.id}`
  }
  return null
}
export const realmPath = realm => REALM_PATH[realm] || '/'

/**
 * Genres you have barely tried (a few titles, under a tenth of that realm's
 * list) but rated well above your average when you did. Counted per realm,
 * since each realm has its own genres and its own Browse.
 */
export function blindSpots(entries, { prior, limit = 4 } = {}) {
  const p = prior ?? overview(entries).mean
  const out = []
  for (const realm of REALM_KEYS) {
    const list = entries.filter(e => e.__type === realm)
    if (!list.length) continue
    const g = new Map()
    for (const e of list) for (const name of new Set(e.genres || [])) {
      const r = g.get(name) || { genre: name, realm, count: 0, sum: 0, rated: 0 }
      r.count++
      const s = ratingOf(e)
      if (s != null) { r.sum += s; r.rated++ }
      g.set(name, r)
    }
    const cap = Math.max(2, Math.floor(list.length * 0.1))
    for (const r of g.values()) {
      if (r.count > cap || !r.rated) continue
      const avg = r.sum / r.rated
      if (avg < Math.max(p + 0.5, 7.5)) continue
      out.push({ ...r, avg, href: browseHref(realm, r.genre) })
    }
  }
  return out.sort((a, b) => b.avg - a.avg || b.rated - a.rated || a.genre.localeCompare(b.genre)).slice(0, limit)
}
export function blindSpotSentence(b) {
  return `You've only tried ${plural(b.count, `${b.genre} title`)} in ${REALM_NAME[b.realm]}, and rated ${b.rated === 1 ? 'it' : 'them'} ${fmtScore(b.avg)}${b.rated > 1 ? ' on average' : ''}.`
}

// ── headline ────────────────────────────────────────────────────────────────
/**
 * One sentence about you, as parts ({ text } or { em }) so the page can
 * highlight the names. Each clause appears only when the data backs it.
 */
export function headline({ entries, credits, crowd, creators, prior }) {
  const ov = overview(entries)
  if (!ov.enough) return null
  const p = prior ?? ov.mean
  const parts = []
  const loved = rankGroups(entries, e => (e.genres || []).map(g => ({ key: g, label: g })), { prior: p })
    .filter(g => g.avg > p)
    .slice(0, 2)
  const top = (creators?.studios?.[0] && (!creators.makers?.[0] || creators.studios[0].weighted >= creators.makers[0].weighted))
    ? creators.studios[0]
    : creators?.makers?.[0] || null
  const trusted = top && top.avg > p ? top : null

  // Clauses that share the subject: "You are drawn to …, trust … above all, and rate …"
  const clauses = []
  if (loved.length) {
    const drawn = [{ text: 'are drawn to ' }]
    loved.forEach((g, i) => { if (i) drawn.push({ text: ' and ' }); drawn.push({ em: g.label }) })
    clauses.push(drawn)
  }
  if (trusted) clauses.push([{ text: 'trust ' }, { em: trusted.label }, { text: ' above all' }])
  if (!clauses.length) clauses.push([{ text: 'average ' }, { em: fmtScore(ov.mean) }, { text: ` across ${plural(ov.n, 'rated title')}` }])
  const c = crowd ?? (credits ? crowdModel(entries, credits) : null)
  if (c?.ready) {
    const lean = crowdLean(c.offset)
    if (lean === 'harder') clauses.push([{ text: 'rate harder than most' }])
    else if (lean === 'kinder') clauses.push([{ text: 'are kinder than the crowd' }])
    else clauses.push([{ text: 'mostly agree with the crowd' }])
  }
  parts.push({ text: 'You ' })
  clauses.forEach((cl, i) => {
    if (i) {
      const last = i === clauses.length - 1
      const andInside = clauses[0].some(x => x.text === ' and ')
      parts.push({ text: !last ? ', ' : (clauses.length > 2 || andInside) ? ', and ' : ' and ' })
    }
    parts.push(...cl)
  })
  parts.push({ text: '.' })
  return parts
}
export const headlineText = parts => (parts || []).map(p => p.text ?? p.em).join('')
