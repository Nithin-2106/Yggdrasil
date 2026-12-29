// What the Search page asks of TMDB, for Midgard and Jotunheim: the same
// finder as components/search/anilistFinder.js describes. TMDB keeps series
// and films apart and sends 20 titles a page, so a search reads every page of
// both and shows them as one list.
import { withCache } from '../../utils/apiCache'
import { fetchTvSlim, mapLimit } from '../../utils/tmdbSearch'
import { EROTIC, inRealm, itemKey } from '../../utils/tmdbRules'
import { readAdult } from '../../utils/adultPref'
import { cleanSearchTerm, fallbackTerms, matchScore, MATCH_MIN } from '../../utils/searchRank'
import { EPISODES, hasPortrait, splitYear, yearSpan } from '../../components/search/searchModel'
import { itemTitle, tmdbImg } from './entryShared'
import { tmdbGet, eroticKeys, isErotic, personPath, isoDay, MINUTE } from './tmdb'

const TTL = 10 * MINUTE
const KINDS = ['tv', 'movie']
const AT_ONCE = 6          // requests in flight
const FIND_PAGES = 12      // per kind and batch: 480 titles read
const DISCOVER_PAGES = 5
// Choosing by length sifts what comes back, so it reads more at a time, best
// known first (TMDB's "popular" is mostly soaps with hundreds of episodes)
const SIFT_PAGES = 8
const LOOK_UPS = 150       // series asked about one by one, per go; answers are kept
const KEYWORD_LOOKS = 90    // titles whose keywords are asked for, best known first
const MAX_PAGES = 500      // TMDB's own limit
// TMDB found it by a name it doesn't send us ("goblin" → Guardian)
const HIDDEN_NAME = 560
const RAN_OUT = new Set(['Ended', 'Canceled', 'Cancelled'])

const dateOf = i => i.first_air_date || i.release_date || ''

const page = (path, params) => withCache(`tmdb:find:${path}:${new URLSearchParams(params)}`, TTL, () => tmdbGet(path, params))

// Pages `from`..`to` of a list; one that fails just means fewer titles
async function readPages(path, params, from, to) {
  const wanted = Array.from({ length: Math.max(0, to - from + 1) }, (_, i) => from + i)
  const read = await mapLimit(wanted, AT_ONCE, n => page(path, { ...params, page: n }))
  return read.flatMap(r => (r.status === 'fulfilled' ? r.value?.results || [] : []))
}

export function createTmdbFinder(rules, source, { votes }) {
  const toItem = (raw, kind, place, floor = 0) => ({
    ...source.toItem(raw, kind),
    names: [raw.name || raw.title, raw.original_name || raw.original_title].filter(Boolean),
    altNames: [],
    genres: source.genresIn(raw, kind),
    rating: raw.vote_average > 0 ? raw.vote_average : null,
    // Votes are the steady sign of a following; popularity adds what's new
    fame: (raw.vote_count || 0) + (raw.popularity || 0) * 3,
    trusted: (raw.vote_count || 0) >= votes.trusted,
    date: dateOf(raw),
    run: !dateOf(raw) || dateOf(raw) > isoDay() ? 'upcoming' : kind === 'movie' ? 'finished' : '',
    count: kind === 'movie' ? null : undefined, // a series' own page says
    thumb: tmdbImg(raw.poster_path, 'w92') || '',
    place, floor,
    adult: !!raw.adult,
  })
  // What a search by words found, by the 18+ choice. TMDB marks few titles
  // itself; the rest is told by their keywords, which its lists don't carry.
  async function sift(items, adult) {
    if (adult === 'with') return items
    const erotic = await eroticKeys(rules).catch(() => new Set())
    const marked = i => i.adult || erotic.has(itemKey({ tmdbKind: i.kind, id: i.id }))
    if (adult === 'no') return items.filter(i => !marked(i))
    const ask = items.filter(i => !marked(i)).sort((a, b) => b.fame - a.fame).slice(0, KEYWORD_LOOKS)
    const told = await mapLimit(ask, AT_ONCE, i => isErotic(i.kind, i.id))
    const more = new Set(ask.filter((_, n) => told[n].value === true).map(i => i.key))
    return items.filter(i => marked(i) || more.has(i.key))
  }
  const known = new Map() // series id → { run, count }, for this visit
  const unique = items => { const seen = new Set(); return items.filter(i => !seen.has(i.key) && seen.add(i.key)) }

  // Every page of `term` in both catalogues, from page `from` on
  async function sweep(term, from, floor, adult, count = FIND_PAGES) {
    let next = null
    const parts = await Promise.all(KINDS.map(async kind => {
      const params = { query: term, include_adult: String(adult !== 'no') }
      const first = await page(`search/${kind}`, { ...params, page: from })
      const total = Math.min(first?.total_pages || 1, MAX_PAGES), last = Math.min(total, from + count - 1)
      if (last < total) next = from + count
      const raw = [...(first?.results || []), ...await readPages(`search/${kind}`, params, from + 1, last)]
      return raw.map((r, i) => ({ r, i })).filter(({ r }) => inRealm(rules, r, adult !== 'no')).map(({ r, i }) => toItem(r, kind, Math.min(1, ((from - 1) * 20 + i) / 60), floor))
    }))
    return { items: await sift(unique(parts.flat()), adult), next }
  }

  async function people(term) {
    const found = await readPages('search/person', { query: term, include_adult: 'false' }, 1, 2)
    // Known for something of this realm: a Hollywood actor has no page in Midgard
    const belongs = p => !p.known_for?.length || p.known_for.some(rules.isOrigin)
    const seen = new Set()
    return found.filter(p => p?.id != null && !seen.has(p.id) && seen.add(p.id) && !p.adult && hasPortrait(p.profile_path) && belongs(p)).map(p => ({
      id: p.id, name: p.name, image: tmdbImg(p.profile_path, 'w185'), to: personPath(p.id), fame: p.popularity || 0,
      sub: (p.known_for || []).map(itemTitle).filter(Boolean).slice(0, 1)[0] || p.known_for_department,
      names: [p.name, p.original_name].filter(Boolean), altNames: [],
    }))
  }

  return {
    ...source,
    length: EPISODES,

    async find(q, { cursor, adult = readAdult(), quick = false } = {}) {
      const { text, year } = splitYear(q)
      const term = cleanSearchTerm(q)
      if (cursor) return { ...await sweep(cursor.term, cursor.page, HIDDEN_NAME, adult).then(r => ({ ...r, next: r.next && { term: cursor.term, page: r.next } })), characters: [], people: [] }
      const [titles, persons] = await Promise.all([sweep(term, 1, HIDDEN_NAME, adult, quick ? 1 : FIND_PAGES), quick || adult === 'only' ? [] : people(term).catch(() => [])])
      let { items } = titles
      let next = titles.next && { term, page: titles.next }
      // Little or nothing: the same words more loosely, and without the year
      const loose = [...new Set([...(year ? [cleanSearchTerm(text)] : []), ...(items.length < 4 ? fallbackTerms(text) : [])])].filter(t => t !== term).slice(0, 2)
      for (const words of loose) {
        const more = await sweep(words, 1, 0, adult, quick ? 1 : FIND_PAGES).catch(() => ({ items: [] }))
        const near = more.items.filter(i => matchScore(text, i.names) >= MATCH_MIN)
        items = unique([...items, ...(near.length || items.length ? near : more.items)])
        if (items.length >= 4 && !year) break
      }
      return { items, characters: [], people: persons, next }
    },

    async discover(v, cursor, { adult = readAdult() } = {}) {
      const from = cursor || 1, batch = v.length ? SIFT_PAGES : DISCOVER_PAGES
      let next = null
      const parts = await Promise.all(source.kindsOf(v.type, v.genres).map(async kind => {
        const params = discoverParams(source, votes, kind, v, adult)
        if (!params) return []
        const first = await page(`discover/${kind}`, { ...params, page: from })
        const total = Math.min(first?.total_pages || 1, MAX_PAGES), last = Math.min(total, from + batch - 1)
        if (last < total) next = from + batch
        const raw = [...(first?.results || []), ...await readPages(`discover/${kind}`, params, from + 1, last)]
        // Asked for by status already, so TMDB's word is taken for it
        return raw.filter(r => inRealm(rules, r, adult !== 'no')).map(r => [r.popularity || 0, { ...toItem(r, kind, 0), ...(v.status && { run: v.status }) }])
      }))
      // Series and films side by side, the best known of either first (Sort by
      // orders them its own way later)
      return { items: unique(parts.flat().sort((a, b) => b[0] - a[0]).map(([, item]) => item)), next }
    },

    /**
     * What TMDB's lists don't say of a series: whether it still runs, and its
     * episodes. The first ones not known yet are looked up; `missed` is how
     * many are still unknown (asking again goes on with those).
     */
    async details(items) {
      const series = items.filter(i => i.kind === 'tv')
      const ask = series.filter(i => !known.has(i.id)).slice(0, LOOK_UPS)
      const read = await mapLimit(ask, AT_ONCE, i => fetchTvSlim(i.id))
      read.forEach((r, n) => { if (r.status === 'fulfilled') known.set(ask[n].id, { run: RAN_OUT.has(r.value.status) ? 'finished' : 'running', count: r.value.number_of_episodes }) })
      const map = new Map(series.flatMap(i => (known.has(i.id) ? [[i.key, known.get(i.id)]] : [])))
      return { map, missed: series.length - map.size }
    },
  }
}

/** discover/tv or discover/movie params for the advanced choices; null when that kind has none. */
export function discoverParams(source, votes, kind, v, adult = 'with') {
  if (kind === 'movie' && (v.status === 'running' || v.length)) return null
  const p = source.baseParams(kind, v.type, v.genres)
  p.include_adult = String(adult !== 'no')
  if (adult === 'only') p.with_keywords = EROTIC.join('|')
  if (adult === 'no') p.without_keywords = [p.without_keywords, ...EROTIC].filter(Boolean).join(',')
  const date = kind === 'movie' ? 'primary_release_date' : 'first_air_date'
  const today = isoDay()
  const [from, to] = yearSpan(v)
  let gte = from ? `${from}-01-01` : '', lte = to ? `${to}-12-31` : ''
  if (v.status === 'upcoming') { if (gte < today) gte = isoDay(1) } else if (v.status || v.sort === 'newest') { if (!lte || lte > today) lte = today }
  if (gte) p[`${date}.gte`] = gte
  if (lte) p[`${date}.lte`] = lte
  // TMDB's numbers: 0 returning, 1 planned, 2 in production; 3 ended, 4 cancelled
  if (kind === 'tv' && v.status === 'running') p.with_status = '0|2'
  if (kind === 'tv' && v.status === 'finished') p.with_status = '3|4'
  if (v.score) { p['vote_average.gte'] = v.score; p['vote_count.gte'] = 10 }
  if (v.sort === 'rated') p['vote_count.gte'] = Math.max(p['vote_count.gte'] || 0, votes.trusted)
  p.sort_by = { popular: 'vote_count.desc', rated: 'vote_average.desc', newest: `${date}.desc` }[v.sort] || (v.length ? 'vote_count.desc' : 'popularity.desc')
  return p
}
