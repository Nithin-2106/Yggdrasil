// What the search fields offer as you type: titles from your lists,
// "Search <realm> for …", and the app's pages. Shared by the realm navbar's
// search (NavSearch.jsx) and the Ctrl K command bar (CommandBar.jsx), so the
// two always find the same things in the same way.
//
// Each option is { key, kind, title, sub?, cover?, tag?, rune?, run }, where
// kind is 'title' | 'search' | 'page' (the renderers pick icons from it).
import axios from 'axios'
import { REALM_KEYS, REALM_META, entryHref } from './featureTheme'
import { matchScore, MATCH_MIN } from '../utils/searchRank'
import { isTmdbRealm } from '../utils/tmdbRules'
import { compareHref, readCompareSet } from '../utils/compare'

const PAGES = [
  { label: 'Yggdrasil', hint: 'The World Tree', to: '/', rune: 'ᛃ', words: 'home landing tree realms' },
  ...REALM_KEYS.flatMap(r => {
    const m = REALM_META[r]
    return [
      { realm: r, page: 'Dashboard', label: `${m.name} Dashboard`, hint: m.sub, to: m.path, rune: m.rune, words: `${m.sub} home` },
      { realm: r, page: 'Archive', label: `${m.name} Archive`, hint: `Trending, top rated and more ${m.sub.toLowerCase()}`, to: `${m.path}?page=Archive`, rune: m.rune, words: `${m.sub} archive browse discover rankings trending top best rated popular airing recent upcoming chart` },
      { realm: r, page: 'My List', label: `${m.name} My List`, hint: `Your ${m.sub.toLowerCase()}`, to: `${m.path}?page=My%20List`, rune: m.rune, words: `${m.sub} list mine library` },
      { realm: r, page: 'Compare', label: `${m.name} Compare`, hint: `${m.sub} side by side`, to: `${m.path}?page=Compare`, rune: m.rune, words: `${m.sub} compare versus vs side by side` },
    ]
  }),
  { label: 'Oracle', hint: 'Your taste, and what to watch next', to: '/oracle', rune: 'ᚷ', words: 'for you recommendations suggest discover taste profile favourite favorite creators studios directors authors crowd sweet spot blind spots' },
  { label: 'Chronicle', hint: 'Everything you watched and read', to: '/chronicle', rune: 'ᛞ', words: 'history log activity timeline streak calendar' },
  { label: 'Analytics', hint: 'Stats and charts', to: '/analytics', rune: 'ᚨ', words: 'stats charts numbers tags' },
  { label: 'Legends', hint: 'Your Top 10 actresses and actors', to: '/legends', rune: 'ᛗ', words: 'top 10 people actor actress cast star favourite favorite birthday ranking past rankings bench' },
  { label: 'Year in Review', hint: 'Your saga of the year', to: '/review', rune: 'ᛃ', words: 'year review recap wrapped' },
  { label: 'Account settings', hint: 'Password, email, backups', to: '/account', rune: 'ᚱ', words: 'settings password email export import backup delete' },
  { label: 'Profile', hint: 'Your legend', to: '/profile', rune: 'ᛗ', words: 'profile sign in sign out' },
]

/** Lower case, accents dropped: what `score` compares. */
export const norm = s => String(s || '').normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase()

/** How well a page label matches a normalised query: 0 (no) to 5 (exact). */
export function score(text, q) {
  const t = norm(text)
  if (!q) return 1
  if (t === q) return 5
  if (t.startsWith(q)) return 4
  if (t.split(/[\s:._-]+/).some(w => w.startsWith(q))) return 3
  if (t.includes(q)) return 2
  // every word of the query appears somewhere
  const words = q.split(/\s+/).filter(Boolean)
  return words.length > 1 && words.every(w => t.includes(w)) ? 1 : 0
}

/** The realm a path belongs to (a REALM_META key), or undefined. */
export const realmOfPath = pathname => REALM_KEYS.find(r => String(pathname || '').startsWith(REALM_META[r].path))

// ── Your lists, cached for a minute (and forgotten on any change) ─────
let listCache = null
let listAt = 0
export function loadLists() {
  if (listCache && Date.now() - listAt < 60000) return listCache
  listAt = Date.now()
  listCache = Promise.all(REALM_KEYS.map(r =>
    axios.get(`/api/media/${r}`).then(res => (Array.isArray(res.data) ? res.data : []).map(e => ({ ...e, _realm: r }))).catch(() => { listAt = 0; return [] }), // try again next time
  )).then(parts => parts.flat())
  return listCache
}
if (typeof window !== 'undefined') {
  const forget = () => { listCache = null }
  for (const ev of ['ygg:list-changed', 'ygg:saved', 'ygg:account-changed']) window.addEventListener(ev, forget)
}

// ── Option builders ─────────────────────────────────────────────────────────

/**
 * Titles in your lists matching `q` (raw text), best first. Same matcher as
 * My List and the realm searches: accents, punctuation, word order,
 * initials and small typos forgiven.
 */
export function listOptions(q, titles, navigate, limit = 8) {
  if (!String(q || '').trim() || !titles?.length) return []
  return titles
    .map(e => ({ e, s: matchScore(q, [e.title]) }))
    .filter(x => x.s >= MATCH_MIN)
    .sort((a, b) => b.s - a.s || String(a.e.title).localeCompare(String(b.e.title)))
    .slice(0, limit)
    .map(({ e }) => {
      const m = REALM_META[e._realm]
      const href = entryHref(e._realm, e) || `${m.path}?page=My%20List`
      const film = e.tmdbKind === 'movie' || e.format === 'Movie'
      const prog = !film && (e.episodes?.current ?? e.chapters?.current)
      const total = e.episodes?.total ?? e.chapters?.total
      return {
        key: `t-${e._realm}-${e._id}`,
        kind: 'title',
        title: e.title,
        sub: `${m.name} · ${e.status}${prog ? ` · ${m.short} ${prog}${total ? `/${total}` : ''}` : ''}`,
        cover: e.coverImage,
        tag: m.sub,
        run: () => navigate(href),
      }
    })
}

/**
 * "Search <realm> for “q”" for each realm in `realms`. */
export function realmSearchOptions(q, realms, navigate) {
  const text = String(q || '').trim()
  if (!text) return []
  return realms.map(r => {
    const m = REALM_META[r]
    return {
      key: `s-${r}`,
      kind: 'search',
      title: `Search ${m.name} for “${text}”`,
      sub: `${m.sub} on ${isTmdbRealm(r) ? 'TMDB' : 'AniList'}`,
      rune: m.rune,
      run: () => navigate(`${m.path}?page=Search&q=${encodeURIComponent(text)}`),
    }
  })
}

/** The other realms after `here` (all of them, `here` first, when it is set). */
export const realmOrder = here => (here ? [here, ...REALM_KEYS.filter(r => r !== here)] : REALM_KEYS)

/**
 * Pages matching `q` (raw text), best first; the realm you are in wins ties.
 * With no query, every page (or the ones listed in `only`, by `to`).
 * `strict` drops loose matches (a query found only mid-word in the
 * keywords, like "ber" in "numbers"): only words starting with it count.
 * `named`: what was typed is the page's own name, so it goes above the titles.
 */
export function pageOptions(q, navigate, { limit = 20, here, only, strict = false } = {}) {
  const query = norm(q).trim()
  const pool = only ? only.map(to => PAGES.find(p => p.to === to)).filter(Boolean) : PAGES
  return pool
    .map((p, i) => {
      // strict: only whole-word starts count (in the label or the keywords)
      const min = strict && query ? 3 : 1
      const label = score(p.label, query)
      return { p, i, named: query.length > 2 && label > 2, s: Math.max(label >= min ? label : 0, score(p.words, query) >= min ? 1 : 0) }
    })
    .filter(x => x.s > 0)
    .sort((a, b) => (query ? b.s - a.s : 0) || (query && here ? (b.p.realm === here) - (a.p.realm === here) : 0) || a.i - b.i)
    .slice(0, limit)
    .map(({ p, named }) => ({ key: `p-${p.to}`, kind: 'page', title: p.label, sub: p.hint, rune: p.rune, named,
      // Compare opens with whatever was being compared in this tab
      run: () => navigate(p.page === 'Compare' ? compareHref(p.realm, readCompareSet(p.realm)) : p.to),
    }))
}

/** A realm's own pages by name, for quick links: realmPagePath('anime', 'Archive'). */
export const realmPagePath = (realm, page) => PAGES.find(p => p.realm === realm && p.page === page)?.to
