// The Archive's tabs, filters and URL, shared by every realm (no React
// or network here). Every realm has the same six tabs in the same order and
// the same three filters; only the choices inside Type and Genre are its own.
import { REALM_META } from '../featureTheme'

// Runes: Wunjo (joy, now showing), Thurisaz (the force of the crowd), Fehu
// (wealth of followers), Tiwaz (glory), Jera (the new harvest), Naudiz (the
// waiting need).
export const TABS = [
  { key: 'airing',   label: 'Currently Airing',  short: 'Airing',    rune: 'ᚹ', note: 'Still running now, the most popular first' },
  { key: 'trending', label: 'Trending',          short: 'Trending',  rune: 'ᚦ', note: 'Getting the most attention right now' },
  { key: 'popular',  label: 'Most Popular',      short: 'Popular',   rune: 'ᚠ', note: 'The biggest followings of all time' },
  { key: 'toprated', label: 'Top Rated',         short: 'Top Rated', rune: 'ᛏ', note: 'The highest scores of all time' },
  { key: 'recent',   label: 'Recently Released', short: 'Recent',    rune: 'ᛃ', note: 'The newest first' },
  { key: 'upcoming', label: 'Upcoming',          short: 'Upcoming',  rune: 'ᚾ', note: 'Not out yet, the most awaited first' },
]
const DEFAULT_TAB = TABS[0].key
/** The tabs a realm's Archive shows: all of them, unless its source names some. */
export const tabsOf = source => (source.tabs ? TABS.filter(t => source.tabs.includes(t.key)) : TABS)

// AniList's genres (the adult-only one left out)
export const ANILIST_GENRES = [
  'Action', 'Adventure', 'Comedy', 'Drama', 'Ecchi', 'Fantasy', 'Horror', 'Mahou Shoujo', 'Mecha',
  'Music', 'Mystery', 'Psychological', 'Romance', 'Sci-Fi', 'Slice of Life', 'Sports', 'Supernatural', 'Thriller',
]

// ── Years: one year ("2024") or a decade ("1990s") ───────────────────────────
const FIRST_YEAR = 1950
const thisYear = () => new Date().getFullYear()

/** The years a value covers, [from, to], or null when it isn't one. */
export function yearRange(value) {
  const m = /^(\d{4})(s?)$/.exec(value || '')
  if (!m || (m[2] && Number(m[1]) % 10)) return null
  const from = Number(m[1])
  return [from, m[2] ? from + 9 : from]
}

/** The Year filter's choices, in groups. Upcoming only looks ahead. */
export function yearGroups(tab, now = thisYear()) {
  const option = v => ({ value: v, label: v })
  const any = { value: '', label: 'Any year' }
  if (tab === 'upcoming') return [{ id: 'years', options: [any, ...[0, 1, 2].map(n => option(String(now + n)))] }]
  const decades = []
  for (let d = Math.floor(now / 10) * 10; d >= FIRST_YEAR; d -= 10) decades.push(option(`${d}s`))
  const years = []
  for (let y = now; y >= FIRST_YEAR; y--) years.push(option(String(y)))
  return [{ id: 'decades', label: 'Decades', options: [any, ...decades] }, { id: 'years', label: 'Years', options: years }]
}

const has = (groups, value) => groups.some(g => g.options.some(o => o.value === value))

// ── The view in the URL (?tab=&type=&genre=&year=) ───────────────────────────
/** What the URL asks for; anything the page doesn't offer falls back. */
export function readView(params, source) {
  const tabs = tabsOf(source), tab = tabs.some(t => t.key === params.get('tab')) ? params.get('tab') : tabs[0].key
  const type = has(source.typeGroups, params.get('type')) ? params.get('type') : 'all'
  const genre = params.get('genre') || ''
  const year = params.get('year') || ''
  return {
    tab,
    type,
    genre: source.genresFor(type).some(g => g.value === genre) ? genre : '',
    year: has(yearGroups(tab), year) ? year : '',
    // Only for a source with languages to choose from
    ...(source.languageGroups && { lang: has(source.languageGroups, params.get('lang')) ? params.get('lang') : '' }),
  }
}

// (the Dashboard's Most popular also asks for a view with `since`: only what
// came out in that many days)
export const viewKey = v => [v.tab, v.type, v.genre, v.year, ...(v.lang ? [v.lang] : [])].join('|')

/** The params with `patch` applied; default values are left out. */
export function withView(params, patch) {
  const next = new URLSearchParams(params)
  for (const [k, v] of Object.entries(patch)) {
    if (!v || (k === 'type' && v === 'all') || (k === 'tab' && v === DEFAULT_TAB)) next.delete(k)
    else next.set(k, v)
  }
  return next
}

/** A realm's Archive: archiveHref('manga', { tab: 'recent', type: 'manhwa' }). */
export function archiveHref(realm, view = {}) {
  return `${REALM_META[realm].path}?${withView(new URLSearchParams({ page: 'Archive' }), view)}`
}

// Browse and Rankings became the Archive: saved links to them open it
const RENAMED = { Browse: 'Archive', Rankings: 'Archive' }
export const currentPage = page => RENAMED[page] || page

// ── Loading ──────────────────────────────────────────────────────────────────
// One "Show more" keeps going until it has this many new titles, or this
// many pages have been read (some are mostly duplicates or have no cover)
const MIN_NEW = 24
const MAX_ROUNDS = 3

/**
 * The next batch of a view. `prev` is { items, cursor }; the cursor is the
 * source's own. Resolves { items, cursor, done, added }. Rejects only when
 * nothing new loaded: a later page failing keeps what came before it.
 * `enough`: how many new titles will do.
 */
export async function loadBatch(source, view, prev, signal, enough = MIN_NEW) {
  const seen = new Set(prev.items.map(i => i.key))
  const added = []
  let { cursor } = prev
  let done = false
  for (let round = 0; round < MAX_ROUNDS && added.length < enough && !done; round++) {
    let page
    try {
      page = await source.loadPage(view, cursor, signal)
    } catch (err) {
      if (!added.length || signal?.aborted) throw err
      break
    }
    if (signal?.aborted) throw Object.assign(new Error('Aborted'), { name: 'AbortError' })
    cursor = page.cursor
    done = page.done
    for (const item of page.items) {
      if (seen.has(item.key)) continue
      seen.add(item.key)
      added.push(item)
    }
  }
  return { items: added.length ? [...prev.items, ...added] : prev.items, cursor, done, added: added.length }
}
