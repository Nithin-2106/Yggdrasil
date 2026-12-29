// The Archive's titles from TMDB, for Midgard and Jotunheim. TMDB keeps
// series and films in separate lists: "All" reads both and merges them into
// one order, so the page works exactly like the other realms'.
import { withCache } from '../../utils/apiCache'
import { ASIAN, ENGLISH, EROTIC, isRealmItem, withoutBlocked } from '../../utils/tmdbRules'
import { tmdbGet, isoDay, GENRE_NAME, MINUTE } from './tmdb'
import { yearRange } from '../../components/archive/archiveModel'

const TTL = 15 * MINUTE
const MAX_PAGES = 500 // TMDB's own limit
const KINDS = ['tv', 'movie']

// ── Midgard's types: a country, series or films, or both at once ─────────────
const COUNTRIES = [
  { key: 'all',      label: 'All',      langs: ['ko', 'zh', 'cn', 'ja'] },
  { key: 'korean',   label: 'Korean',   langs: ['ko'],       typeKey: 'Kdrama' },
  { key: 'chinese',  label: 'Chinese',  langs: ['zh', 'cn'], typeKey: 'Cdrama' },
  { key: 'japanese', label: 'Japanese', langs: ['ja'],       typeKey: 'Jdrama' },
]
const GROUPS = [
  { id: 'both',   label: 'Series and films', kinds: KINDS,     noun: '' },
  { id: 'series', label: 'Series',           kinds: ['tv'],    noun: 'series' },
  { id: 'films',  label: 'Films',            kinds: ['movie'], noun: 'films' },
]
const ASIAN_GROUPS = GROUPS.map(g => ({
  id: g.id,
  label: g.label,
  types: COUNTRIES.map(c => ({
    value: g.id === 'both' ? c.key : c.key === 'all' ? g.id : `${c.key}-${g.id}`,
    label: c.label,
    // The closed dropdown says both: "Korean films"
    full: g.noun ? `${c.label} ${g.noun}` : c.label,
    kinds: g.kinds, langs: c.langs, typeKey: c.typeKey,
  })),
}))

// ── Jotunheim's types: the formats; made-for-TV films are its specials ───────
const TV_MOVIE = 10770
const ENGLISH_GROUPS = [{
  id: 'type',
  types: [
    { value: 'all',      label: 'All',     kinds: KINDS },
    { value: 'series',   label: 'Series',  kinds: ['tv'] },
    { value: 'films',    label: 'Movie',   kinds: ['movie'], typeKey: 'Movie', without: TV_MOVIE },
    { value: 'specials', label: 'Special', kinds: ['movie'], typeKey: 'Special', genre: TV_MOVIE },
  ].map(t => ({ ...t, langs: ['en'] })),
}]

// ── Genre: one list for both kinds ───────────────────────────────────────────
// TMDB names and splits genres differently for series and films ("Sci-Fi &
// Fantasy" against two of them), and some exist for one kind only
const GENRES = [
  { value: 'Action',    tv: 10759, movie: 28 },
  { value: 'Adventure', tv: 10759, movie: 12 },
  { value: 'Animation', tv: 16,    movie: 16, english: true },
  { value: 'Comedy',    tv: 35,    movie: 35 },
  { value: 'Crime',     tv: 80,    movie: 80 },
  { value: 'Drama',     tv: 18,    movie: 18 },
  { value: 'Family',    tv: 10751, movie: 10751 },
  { value: 'Fantasy',   tv: 10765, movie: 14 },
  { value: 'History',              movie: 36 },
  { value: 'Horror',               movie: 27 },
  { value: 'Music',                movie: 10402 },
  { value: 'Mystery',   tv: 9648,  movie: 9648 },
  { value: 'Romance',              movie: 10749 },
  { value: 'Sci-Fi',    tv: 10765, movie: 878 },
  { value: 'Soap',      tv: 10766 },
  { value: 'Thriller',             movie: 53 },
  { value: 'War',       tv: 10768, movie: 10752 },
  { value: 'Western',   tv: 37,    movie: 37, english: true },
]
// Midgard has no animation, and next to no westerns
const genresIn = rules => GENRES.filter(g => !g.english || rules === ENGLISH)
const genreOf = value => GENRES.find(g => g.value === value)
// A card has room for one word: "Sci-Fi & Fantasy" is "Sci-Fi" there
const shortGenre = name => name?.replace('Science Fiction', 'Sci-Fi').replace(/ & .*/, '') || null

/** A realm's Archive genre for one of TMDB's genre names, or null when it has none. */
export const archiveGenre = (name, rules = ASIAN) => genresIn(rules).find(g => name && (GENRE_NAME[g.tv] === name || GENRE_NAME[g.movie] === name))?.value || null

function genresOf(rules, kinds) {
  return genresIn(rules).filter(g => kinds.some(k => g[k])).map(g => ({
    value: g.value,
    label: g.value,
    hint: kinds.length > 1 && !(g.tv && g.movie) ? (g.tv ? 'Series only' : `${rules === ENGLISH ? 'Movies' : 'Films'} only`) : undefined,
  }))
}

// ── Requests ─────────────────────────────────────────────────────────────────
const dateField = kind => (kind === 'movie' ? 'primary_release_date' : 'first_air_date')
// A score only counts once enough people have voted, and far more people
// vote on English titles
const MIN_VOTES = { drama: { tv: 100, movie: 150 }, screen: { tv: 300, movie: 1000 } }

// TMDB lists pro wrestling as scripted series. Its keywords for the real
// shows (joshi puroresu, puroresu, sports entertainment); plain "pro
// wrestling" would also catch dramas about it.
const WRESTLING = '367574,221524,191498'
/**
 * TMDB lists many variety and children's shows as scripted too. Among
 * series still running, one that began over three years ago and has no story
 * genre at all (nothing, or only Comedy, Family or Kids) is one of those.
 * (Midgard only: English sitcoms run for a decade as plain Comedy.)
 */
const STORYLESS = new Set([35, 10751, 10762])
export function isLongRunningShow(item) {
  return !!item.first_air_date && item.first_air_date < isoDay(-3 * 365)
    && (item.genre_ids || []).every(g => STORYLESS.has(g))
}

/** What every discover request of a realm asks: its language, type and genres. */
function baseParams(rules, type, kind, genres) {
  const p = {
    with_original_language: type.langs.join('|'),
    without_genres: [withoutBlocked(rules), type.without].filter(Boolean).join(','),
    include_adult: 'false',
    sort_by: 'popularity.desc',
  }
  // Scripted series and miniseries (TMDB's types 4 and 2)
  if (kind === 'tv') { p.with_type = '2|4'; p.without_keywords = WRESTLING }
  const ids = [type.genre, ...genres.map(g => genreOf(g)[kind])].filter(Boolean)
  if (ids.length) p.with_genres = ids.length > 1 ? ids.join(',') : ids[0]
  return p
}

/** discover/tv or discover/movie params for a page of a view of `type`. */
function tmdbParams(rules, type, kind, view, page) {
  const date = dateField(kind)
  const today = isoDay()
  const p = baseParams(rules, type, kind, view.genre ? [view.genre] : [])
  p.without_keywords = [p.without_keywords, ...EROTIC].filter(Boolean).join(',')
  let from = null
  let to = view.tab === 'upcoming' ? null : today
  switch (view.tab) {
    case 'airing':
      // Series with an episode within a week either way; films in cinemas
      if (kind === 'tv') { p['air_date.gte'] = isoDay(-7); p['air_date.lte'] = isoDay(7) }
      else from = isoDay(-60)
      break
    case 'trending':
      // What's drawing attention among the past year's titles: without the
      // limit, decades-old daily series fill the top. A chosen year replaces it.
      p['vote_count.gte'] = 10
      if (!view.year) from = isoDay(-365)
      break
    case 'popular':
      p.sort_by = 'vote_count.desc'
      if (view.since) from = isoDay(-view.since)
      break
    case 'toprated': p.sort_by = 'vote_average.desc'; p['vote_count.gte'] = MIN_VOTES[rules.key][kind]; break
    case 'recent':   p.sort_by = `${date}.desc`; break
    default:         from = today
  }
  const range = yearRange(view.year)
  if (range) {
    const [first, last] = [`${range[0]}-01-01`, `${range[1]}-12-31`]
    if (!from || first > from) from = first
    if (!to || last < to) to = last
  }
  if (from) p[`${date}.gte`] = from
  if (to) p[`${date}.lte`] = to
  p.page = page
  return p
}

const dateOf = item => item.first_air_date || item.release_date || ''
/** What a tab orders by, to merge series with films. */
const RANK = {
  popular: i => i.vote_count || 0,
  toprated: i => i.vote_average || 0,
  recent: dateOf,
}
const rankOf = (tab, item) => (RANK[tab] ? RANK[tab](item) : item.popularity || 0)

/**
 * Takes titles off the front of each kind's queue, best first, for as long
 * as every kind that has more pages still has one queued (an empty queue
 * could be about to bring something better).
 */
export function mergeQueues(queues) {
  const left = queues.map(q => ({ ...q, items: [...q.items] }))
  const out = []
  while (left.every(q => q.items.length || q.done)) {
    const open = left.filter(q => q.items.length)
    if (!open.length) break
    const best = open.reduce((a, b) => (b.items[0].rank > a.items[0].rank ? b : a))
    out.push(best.items.shift().item)
  }
  return { out, left }
}

// What a new entry is made of (entryShared.js, quickAddPayload)
const ADDS = ['id', 'name', 'title', 'original_name', 'original_title', 'poster_path', 'genre_ids', 'first_air_date', 'release_date', 'original_language', 'origin_country']
const toAdd = item => Object.fromEntries(ADDS.filter(k => item[k] !== undefined).map(k => [k, item[k]]))

/** The Archive's source for a realm (see components/archive/ArchivePage). */
export function createTmdbSource(rules, { path, typeLabel }) {
  const asian = rules === ASIAN
  const groups = asian ? ASIAN_GROUPS : ENGLISH_GROUPS
  const types = new Map(groups.flatMap(g => g.types).map(t => [t.value, t]))
  const params = (kind, view, page) => tmdbParams(rules, types.get(view.type), kind, view, page)
  const shows = (item, kind, tab) => isRealmItem(rules, item)
    && !(asian && kind === 'tv' && tab === 'airing' && isLongRunningShow(item))
  const toItem = (item, kind) => ({
    // Series and films number their titles separately
    key: `${kind}-${item.id}`,
    id: item.id,
    kind,
    title: item.name || item.title || item.original_name || item.original_title || '',
    cover: item.poster_path,
    typeKey: rules.typeOf(item),
    type: typeLabel(rules.typeOf(item)),
    year: dateOf(item).slice(0, 4) || null,
    score: item.vote_average > 0 ? item.vote_average.toFixed(1) : null,
    // Beside the year: what the badge doesn't say
    detail: asian ? (kind === 'movie' ? 'Film' : 'Series') : shortGenre(GENRE_NAME[(item.genre_ids || []).find(g => g !== TV_MOVIE)]),
    to: `${path}?page=Info&id=${item.id}${kind === 'movie' ? '&kind=movie' : ''}`,
    following: item.vote_count || 0,
    part: { id: item.id, tmdbKind: kind, item: toAdd(item) }, // how your list finds it, and what adds it
  })

  const kindsOf = (type, genres = []) => types.get(type).kinds.filter(k => genres.every(g => genreOf(g)[k]))
  return {
    site: 'TMDB',
    toItem,
    kindsOf,
    baseParams: (kind, type, genres) => baseParams(rules, types.get(type), kind, genres),
    // The Genre filter's names for a title's TMDB genres
    genresIn: (item, kind) => genresIn(rules).filter(g => g[kind] && (item.genre_ids || []).includes(g[kind])).map(g => g.value),
    isType: (item, value) => { const t = types.get(value); return t.kinds.includes(item.kind) && (!t.typeKey || t.typeKey === item.typeKey) },
    typeGroups: groups.map(g => ({ id: g.id, label: g.label, options: g.types.map(({ value, label, full }) => ({ value, label, full })) })),
    genresFor: type => genresOf(rules, (types.get(type) || types.get('all')).kinds),
    params,
    // cursor: one queue per kind, { kind, next, done, items: [{ rank, item }] }
    async loadPage(view, cursor, signal) {
      const queues = cursor || kindsOf(view.type, view.genre ? [view.genre] : [])
        .map(kind => ({ kind, next: 1, done: false, items: [] }))
      const filled = await Promise.all(queues.map(async q => {
        if (q.items.length || q.done) return q
        const query = params(q.kind, view, q.next)
        const data = await withCache(
          `tmdb:archive:${q.kind}:${new URLSearchParams(query)}`, TTL,
          () => tmdbGet(`discover/${q.kind}`, query, signal), { persist: q.next === 1 })
        const results = data?.results || []
        return {
          kind: q.kind,
          next: q.next + 1,
          done: !results.length || q.next >= Math.min(Number(data.total_pages) || 1, MAX_PAGES),
          items: results.filter(i => shows(i, q.kind, view.tab)).map(i => ({ rank: rankOf(view.tab, i), item: toItem(i, q.kind) })),
        }
      }))
      const { out, left } = mergeQueues(filled)
      return { items: out, cursor: left, done: left.every(q => q.done && !q.items.length) }
    },
  }
}
