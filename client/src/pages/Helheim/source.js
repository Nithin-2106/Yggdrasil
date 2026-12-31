// Helheim's titles from TMDB: films and series its keywords call erotic, in
// Korean, Chinese, Japanese and English. Unlike the other realms' lists
// nothing here is kept on the device, only in memory.
import { yearRange } from '../../components/archive/archiveModel'
import { Uncached, withCache } from '../../utils/apiCache'
import { matchScore, MATCH_MIN } from '../../utils/searchRank'
import { EROTIC, inRealm, itemKey, itemKind } from '../../utils/tmdbRules'
import { mapLimit } from '../../utils/tmdbSearch'
import { mergeQueues } from '../TmdbRealm/archiveSource'
import { createTmdbFinder } from '../TmdbRealm/finder'
import { tmdbImg } from '../TmdbRealm/entryShared'
import { HOUR, MINUTE, isoDay, tmdbGet } from '../TmdbRealm/tmdb'
import { BARRED, BL, mustStayOut } from './guard'

const KINDS = ['tv', 'movie'], MAX_PAGES = 500, AT_ONCE = 8
const SPECIAL = 10770 // made for TV
const dateField = kind => (kind === 'movie' ? 'primary_release_date' : 'first_air_date')
const dateOf = i => i.first_air_date || i.release_date || ''

const LANGUAGES = ['ko', 'zh', 'cn', 'ja', 'en']
// The Archive's Language filter; TMDB files Cantonese apart
const CODES = { ko: 'ko', zh: 'zh|cn', ja: 'ja', en: 'en' }
const LANGUAGE_GROUPS = [{ id: 'lang', options: [['', 'Any language'], ['ko', 'Korean'], ['zh', 'Chinese'], ['ja', 'Japanese'], ['en', 'English']].map(([value, label]) => ({ value, label })) }]

const formatOf = (item, kind) => (kind !== 'movie' ? 'Series' : (item.genre_ids || (item.genres || []).map(g => g.id)).includes(SPECIAL) ? 'Special' : 'Movie')
/** The rules (utils/tmdbRules.js) its titles go by. */
export const HIDDEN = {
  key: 'hel', cachePart: 'hel:', languages: ['ko', 'zh|cn', 'ja', 'en'],
  blocked: new Set([16, 10764, 10767, 10763]), // no animation, reality, talk or news
  isOrigin: item => LANGUAGES.includes((item?.original_language || '').toLowerCase()),
  isOther: mustStayOut,
  refuses: d => d.adult || mustStayOut(d), // a title's page with its keywords
  typeOf: item => formatOf(item, itemKind(item)),
  fallbackType: item => formatOf(item, itemKind(item)),
  entryFields: (item, kind) => ({ format: formatOf(item, kind) }),
}

// ── Which titles are its own ────────────────────────────────────────────────
// TMDB's lists don't carry keywords, and leaving some out by number misses
// those only their name gives away: every title's own are read before it shows.
const known = new Map() // itemKey → is it one of Helheim's
const barred = new Set() // itemKeys whose keywords keep them out
const knownAs = (kind, id) => known.get(`${kind}:${id}`)
const asking = new Map() // itemKey → the lookup under way
async function readWords(kind, id) {
  const d = await tmdbGet(`${kind}/${id}/keywords`), words = d.keywords || d.results || []
  const out = mustStayOut({ overview: '-', keywords: { results: words } }), own = !out && words.some(k => EROTIC.includes(k.id))
  if (out) barred.add(`${kind}:${id}`)
  known.set(`${kind}:${id}`, own)
}
function lookUp(kind, id) {
  const key = `${kind}:${id}`
  if (!asking.has(key)) asking.set(key, readWords(kind, id).finally(() => asking.delete(key)))
  return asking.get(key)
}
/** Finds out about [{ kind, id }]; one that can't be told stays out. */
export async function learn(titles) {
  await mapLimit(titles.filter(t => knownAs(t.kind, t.id) === undefined), AT_ONCE, t => lookUp(t.kind, t.id))
}
/** Has this title been told apart yet? */
export const isKnown = (kind, id) => knownAs(kind, id) !== undefined
/** May it be shown? Not before its keywords have been read. */
export const mayShow = (kind, id) => isKnown(kind, id) && !barred.has(`${kind}:${id}`)
/** Is this list item one of its titles, as far as is known? */
export const isHidden = item => !!item?.poster_path && inRealm(HIDDEN, item) && known.get(itemKey(item)) === true

// ── Lists ───────────────────────────────────────────────────────────────────
function baseParams(base, kind, type, genres) {
  const p = base.baseParams(kind, type, genres)
  return { ...p, with_original_language: LANGUAGES.join('|'), without_keywords: [p.without_keywords, ...BARRED, ...BL].filter(Boolean).join(',') }
}

const RANK = { popular: i => i.vote_count || 0, toprated: i => i.vote_average || 0, recent: dateOf }
const rankOf = (tab, item) => (RANK[tab] ? RANK[tab](item) : item.popularity || 0)
// A score only counts once enough people have voted, and few vote on these
const ENOUGH = { tv: 5, movie: 20 }

function viewParams(base, kind, view, page) {
  const p = { ...baseParams(base, kind, view.type, view.genre ? [view.genre] : []), with_keywords: EROTIC.join('|') }
  const date = dateField(kind), today = isoDay()
  let from = null, to = today
  switch (view.tab) {
    // (one year holds too few of these)
    case 'trending': if (!view.year) from = isoDay(-3 * 365); break
    case 'popular': p.sort_by = 'vote_count.desc'; if (view.since) from = isoDay(-view.since); break
    case 'toprated': p.sort_by = 'vote_average.desc'; p['vote_count.gte'] = ENOUGH[kind]; break
    default: p.sort_by = `${date}.desc` // recent
  }
  const range = yearRange(view.year)
  if (range) {
    const first = `${range[0]}-01-01`, last = `${range[1]}-12-31`
    if (!from || first > from) from = first
    if (last < to) to = last
  }
  if (from) p[`${date}.gte`] = from
  p[`${date}.lte`] = to
  if (view.lang) p.with_original_language = CODES[view.lang]
  p.page = page
  return p
}

/** Those of TMDB's items that are Helheim's; rejects when none could be told. */
async function own(kind, items) {
  await learn(items.map(i => ({ kind, id: i.id })))
  const told = items.filter(i => isKnown(kind, i.id))
  if (items.length && !told.length) throw new Error('Keywords could not be read')
  return told.filter(i => knownAs(kind, i.id))
}

/** One page of a list asked for by keyword: { items (TMDB's), pages }. */
async function listPage(kind, params, signal) {
  const data = await withCache(`hel:${kind}:${new URLSearchParams(params)}`, 15 * MINUTE, () => tmdbGet(`discover/${kind}`, params, signal))
  return {
    items: (data?.results || []).filter(i => i.poster_path && inRealm(HIDDEN, i)),
    least: data?.results?.at(-1)?.vote_count || 0, got: data?.results?.length || 0, pages: Math.min(Number(data?.total_pages) || 1, MAX_PAGES),
  }
}

/** The Archive's source: `base` (createTmdbSource's) with Helheim's own lists. */
export function hiddenSource(base) {
  const params = (kind, view, page) => viewParams(base, kind, view, page)
  return {
    ...base,
    tabs: ['trending', 'popular', 'toprated', 'recent'],
    languageGroups: LANGUAGE_GROUPS,
    baseParams: (kind, type, genres) => baseParams(base, kind, type, genres),
    params,
    async loadPage(view, cursor, signal) {
      const queues = cursor || base.kindsOf(view.type, view.genre ? [view.genre] : []).map(kind => ({ kind, next: 1, done: false, items: [] }))
      const filled = await Promise.all(queues.map(async q => {
        if (q.items.length || q.done) return q
        const { items, got, pages } = await listPage(q.kind, params(q.kind, view, q.next), signal)
        return { kind: q.kind, next: q.next + 1, done: !got || q.next >= pages, items: (await own(q.kind, items)).map(i => ({ rank: rankOf(view.tab, i), item: base.toItem(i, q.kind) })) }
      }))
      const { out, left } = mergeQueues(filled)
      return { items: out, cursor: left, done: left.every(q => q.done && !q.items.length) }
    },
  }
}

// ── The Dashboard's boxes ───────────────────────────────────────────────────
const TYPE = { tv: 'series', movie: 'all' }
/** Its loaders: { trending, recent, explore }, each resolving to TMDB's items. */
export function hiddenRails(base) {
  const pull = async (tab, page = 1) => {
    const asked = await Promise.allSettled(KINDS.map(async kind => own(kind, (await listPage(kind, viewParams(base, kind, { tab, type: TYPE[kind], genre: '', year: '' }, page))).items)))
    if (asked.every(r => r.status === 'rejected')) throw asked[0].reason
    return asked.flatMap(r => r.value || []).sort((a, b) => (rankOf(tab, b) > rankOf(tab, a) ? 1 : -1))
  }
  return {
    trending: () => pull('trending').then(l => l.slice(0, 20)),
    recent: () => pull('recent').then(l => l.slice(0, 20)),
    explore: async () => {
      const asked = await Promise.allSettled([pull('popular'), pull('popular', 2), pull('toprated')])
      if (asked.every(r => r.status === 'rejected')) throw asked[0].reason
      const seen = new Set()
      return asked.flatMap(r => r.value || []).filter(i => !seen.has(itemKey(i)) && seen.add(itemKey(i)))
    },
  }
}

// ── Search ──────────────────────────────────────────────────────────────────
const LOOKS = 90, QUICK_LOOKS = 24, SHELF_PAGES = 20
/**
 * The best-known of its titles, read once an hour: { items, floor }. It holds
 * every series, and every film with more votes than `floor`; so of what a
 * search finds, only lesser-known films still have to be looked up.
 */
const bestKnown = source => withCache('hel:best-known', HOUR, async () => {
  const pages = async (kind, most) => {
    const params = page => source.params(kind, { tab: 'popular', type: TYPE[kind], genre: '', year: '' }, page)
    const first = await listPage(kind, params(1)), last = Math.min(most, first.pages)
    const rest = await mapLimit(Array.from({ length: last - 1 }, (_, i) => i + 2), AT_ONCE, n => listPage(kind, params(n)))
    const all = [first, ...rest.map(r => r.value)], read = all.filter(Boolean)
    return { items: [...new Map(read.flatMap(p => p.items).map(i => [i.id, i])).values()], whole: read.length === all.length, floor: last < first.pages ? read.at(-1).least : -1 }
  }
  const [tv, movie] = await Promise.all([pages('tv', 5), pages('movie', SHELF_PAGES)])
  const found = {
    items: [...tv.items.map(raw => ({ raw, kind: 'tv' })), ...movie.items.map(raw => ({ raw, kind: 'movie' }))],
    floor: { tv: tv.whole ? tv.floor : Infinity, movie: movie.whole ? movie.floor : Infinity },
  }
  if (!tv.whole || !movie.whole) throw new Uncached(found)
  return found
})

/** A list item as the search shows it (the same shape as TmdbRealm/finder.js's). */
const toResult = (source, { votes }, raw, kind) => ({
  ...source.toItem(raw, kind),
  names: [raw.name || raw.title, raw.original_name || raw.original_title].filter(Boolean), altNames: [],
  genres: source.genresIn(raw, kind),
  rating: raw.vote_average > 0 ? raw.vote_average : null,
  fame: (raw.vote_count || 0) + (raw.popularity || 0) * 3,
  trusted: (raw.vote_count || 0) >= votes.trusted,
  date: dateOf(raw), run: kind === 'movie' ? 'finished' : '', count: kind === 'movie' ? null : undefined,
  thumb: tmdbImg(raw.poster_path, 'w92'), place: 1, floor: 0, adult: false,
})

/** The realms' own search (TmdbRealm/finder.js), kept to Helheim's titles and to titles alone. */
export function hiddenFinder(source, options) {
  const inner = createTmdbFinder(HIDDEN, source, options)
  // Of what a search finds, those that are its own: the best known are looked up
  const mine = async (items, most, best) => {
    const has = new Set(best.items.map(i => `${i.kind}:${i.raw.id}`))
    const open = items.filter(i => !i.adult && !isKnown(i.kind, i.id) && (has.has(`${i.kind}:${i.id}`) || i.following <= best.floor[i.kind]))
    await learn(open.sort((a, b) => b.fame - a.fame).slice(0, most))
    return items.filter(i => !i.adult && knownAs(i.kind, i.id) === true)
  }
  return {
    ...inner,
    async find(q, { cursor, quick } = {}) {
      const [r, best] = await Promise.all([
        inner.find(q, { cursor, quick, adult: 'with' }),
        bestKnown(source).catch(() => ({ items: [], floor: { tv: Infinity, movie: Infinity } })),
      ])
      const most = quick ? QUICK_LOOKS : LOOKS, items = await mine(r.items, most, best)
      const has = new Set(items.map(i => i.key))
      // Named like it, but too far down TMDB's own results
      const missed = cursor ? [] : best.items.map(({ raw, kind }) => toResult(source, options, raw, kind)).filter(i => !has.has(i.key) && matchScore(q, i.names) >= MATCH_MIN)
      return { ...r, items: [...items, ...await mine(missed, most, best)], characters: [], people: [] }
    },
    async discover(view, cursor) {
      const r = await inner.discover(view, cursor, { adult: 'only' })
      const open = r.items.filter(i => !i.adult)
      await learn(open)
      if (open.length && !open.some(i => isKnown(i.kind, i.id))) throw new Error('Keywords could not be read')
      return { ...r, items: open.filter(i => knownAs(i.kind, i.id)) }
    },
  }
}
