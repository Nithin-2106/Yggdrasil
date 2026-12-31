// Compare up to three titles. Fetches the facts for each realm in one shape
// (components/compare/decide.js weighs them), and keeps the realm's current
// selection for this tab, so "Compare" on one Info page and then another
// builds up the same set.
import { anilistFetchCached } from './anilistClient'
import { withCache } from './apiCache'
import { safeFetch } from './tmdbSearch'
import { dayKey } from './history'
import { REALM_META, filmWord } from '../components/featureTheme'
import { TMDB_RULES, isTmdbRealm } from './tmdbRules'

export const COMPARE_MAX = 3
const DAY = 24 * 60 * 60 * 1000

// ── The selection: `?page=Compare&ids=1,2` (TMDB realms: `tv:1396,movie:603`) ──
const keyOf = realm => `ygg:compare:${realm}`

/** One item as written in the address: '123' or, in a TMDB realm, 'tv:123'. */
export function compareToken(realm, id, kind = 'tv') {
  return isTmdbRealm(realm) ? `${kind === 'movie' ? 'movie' : 'tv'}:${id}` : String(id)
}
/** Parses `ids` from the address. Unknown bits are dropped; at most three. */
export function parseCompareIds(realm, raw) {
  const out = []
  for (const part of String(raw || '').split(',')) {
    const t = part.trim()
    if (!t) continue
    if (isTmdbRealm(realm)) {
      const m = /^(tv|movie):(\d+)$/.exec(t) || /^(\d+)$/.exec(t)
      if (!m) continue
      const item = m.length === 3 ? { kind: m[1], id: m[2] } : { kind: 'tv', id: m[1] }
      if (!out.some(o => o.id === item.id && o.kind === item.kind)) out.push(item)
    } else if (/^\d+$/.test(t) && !out.some(o => o.id === t)) {
      out.push({ kind: 'tv', id: t })
    }
    if (out.length >= COMPARE_MAX) break
  }
  return out
}
export function compareHref(realm, items) {
  const ids = items.slice(0, COMPARE_MAX).map(i => compareToken(realm, i.id, i.kind)).join(',')
  return `${REALM_META[realm].path}?page=Compare${ids ? `&ids=${ids}` : ''}`
}
export function readCompareSet(realm) {
  try { return parseCompareIds(realm, sessionStorage.getItem(keyOf(realm))) } catch { return [] }
}
export function writeCompareSet(realm, items) {
  try { sessionStorage.setItem(keyOf(realm), items.slice(0, COMPARE_MAX).map(i => compareToken(realm, i.id, i.kind)).join(',')) } catch { /* private mode */ }
}
/**
 * The Compare page with this title added to what you were already comparing
 * (the oldest drops off past three). For the "Compare" button on Info pages.
 */
export function compareWithHref(realm, id, kind = 'tv') {
  const now = readCompareSet(realm).filter(i => !(String(i.id) === String(id) && i.kind === (kind || 'tv')))
  const next = [...now, { id: String(id), kind: kind || 'tv' }].slice(-COMPARE_MAX)
  return compareHref(realm, next)
}

// ── Facts ──
// One title, whichever service it came from:
//   id, kind, title, cover, about, year, years, film
//   genres, themes, makers, format, source, country
//   units, unitMinutes, minutes   how long it is (null where unknown);
//   seasons, volumes              `rough` when a length had to be guessed
//   rough                         from the realm's usual one
//   state   'finished' | 'running' | 'stopped' | 'upcoming'
//   nextAt  when the next episode airs (ms), or null
//   score (0–10), trusted, followers
//   fans    ids ("kind:id") its fans also like
//   before  the title it continues, or null
//   add     the item utils/quickAdd takes
const MAIN_TAG = 60
const ANILIST_QUERY = `
query ($ids: [Int]) {
  Page(perPage: ${COMPARE_MAX}) {
    media(id_in: $ids) {
      id type format status episodes chapters volumes duration source countryOfOrigin description(asHtml: false)
      startDate { year month day } endDate { year month day }
      nextAiringEpisode { airingAt }
      title { userPreferred english romaji }
      coverImage { extraLarge large medium }
      averageScore popularity
      genres
      tags { name rank isMediaSpoiler }
      studios(isMain: true) { nodes { name } }
      staff(perPage: 6, sort: RELEVANCE) { edges { role node { name { full } } } }
      recommendations(sort: RATING_DESC, perPage: 25) { nodes { rating mediaRecommendation { id type } } }
      relations { edges { relationType(version: 2) node { id type format title { userPreferred english romaji } } } }
    }
  }
}`

const FORMAT = { TV: 'TV series', TV_SHORT: 'TV short', MOVIE: 'Film', SPECIAL: 'Special', OVA: 'OVA', ONA: 'ONA', MUSIC: 'Music', MANGA: 'Manga', NOVEL: 'Light novel', ONE_SHOT: 'One-shot' }
// Not needed to follow what comes after them
const SIDE_STORY = new Set(['NOVEL', 'ONE_SHOT', 'SPECIAL', 'OVA', 'MUSIC'])
const STATE = { FINISHED: 'finished', RELEASING: 'running', HIATUS: 'stopped', CANCELLED: 'stopped', NOT_YET_RELEASED: 'upcoming' }
const SOURCE = { ORIGINAL: 'Original story', MANGA: 'Manga', LIGHT_NOVEL: 'Light novel', NOVEL: 'Novel', VISUAL_NOVEL: 'Visual novel', VIDEO_GAME: 'Video game', WEB_NOVEL: 'Web novel', WEB_COMIC: 'Webcomic' }
const COUNTRY = { JP: 'Japan', KR: 'South Korea', CN: 'China', TW: 'Taiwan', HK: 'Hong Kong', TH: 'Thailand', US: 'United States', GB: 'United Kingdom', CA: 'Canada', AU: 'Australia', NZ: 'New Zealand', IE: 'Ireland', PH: 'Philippines' }
// A usual episode, chapter or film, for titles whose length isn't given
const USUAL_MINUTES = { anime: 24, manga: 5, drama: 60, screen: 45 }
const USUAL_FILM = 110
// Followers (votes on TMDB) before a score says much
const TRUST = { anime: 1000, manga: 500, drama: 20, screen: 100 }

const titleOf = m => m?.title?.english || m?.title?.userPreferred || m?.title?.romaji || 'Untitled'
const span = (from, to, state) => {
  if (!from) return ''
  if (state === 'running') return `${from} – now`
  return to && to !== from ? `${from} – ${to}` : String(from)
}
const plain = s => String(s || '').replace(/<br\s*\/?>/gi, ' ').replace(/<[^>]*>/g, '').replace(/&quot;/g, '"').replace(/&#0?39;|&rsquo;/g, '’').replace(/&amp;/g, '&').replace(/&mdash;/g, '—').replace(/\s*\((?:Source|Written by)[^)]*\)\s*$/i, '').replace(/\s+/g, ' ').trim()
function lengthOf(realm, { film, units, unitMinutes, running }) {
  if (film) return { units: 1, unitMinutes: unitMinutes || USUAL_FILM, minutes: unitMinutes || USUAL_FILM, rough: !unitMinutes }
  const each = unitMinutes || (USUAL_MINUTES[realm] ?? 45)
  return { units: units || null, unitMinutes: each, minutes: units ? units * each : null, rough: !unitMinutes || !!running }
}

export function fromAniList(m, realm) {
  const manga = realm === 'manga'
  const state = STATE[m.status] || ''
  const film = m.format === 'MOVIE'
  const staff = (m.staff?.edges || []).filter(e => /story|original|art/i.test(e.role)).map(e => e.node?.name?.full).filter(Boolean)
  const prequel = (m.relations?.edges || []).find(e => e.relationType === 'PREQUEL' && e.node?.type === m.type && !SIDE_STORY.has(e.node.format))?.node
  const cover = m.coverImage?.extraLarge || m.coverImage?.large || m.coverImage?.medium || ''
  const year = m.startDate?.year || null
  return {
    id: String(m.id), kind: 'tv', title: titleOf(m), cover, film, year, state,
    about: plain(m.description),
    years: span(year, m.endDate?.year, state),
    genres: m.genres || [],
    themes: (m.tags || []).filter(t => !t.isMediaSpoiler && t.rank >= MAIN_TAG).slice(0, 5).map(t => t.name),
    makers: manga ? [...new Set(staff)].slice(0, 2) : (m.studios?.nodes || []).map(s => s.name).slice(0, 2),
    format: FORMAT[m.format] || '',
    source: SOURCE[m.source] || '',
    country: COUNTRY[m.countryOfOrigin] || m.countryOfOrigin || '',
    volumes: m.volumes || null, seasons: null,
    ...lengthOf(realm, { film, units: manga ? m.chapters : m.episodes, unitMinutes: manga ? null : m.duration, running: state === 'running' }),
    nextAt: m.nextAiringEpisode?.airingAt ? m.nextAiringEpisode.airingAt * 1000 : null,
    score: m.averageScore ? m.averageScore / 10 : null,
    followers: m.popularity || 0,
    trusted: (m.popularity || 0) >= TRUST[realm],
    fans: (m.recommendations?.nodes || []).filter(n => (n.rating || 0) > 0 && n.mediaRecommendation?.type === m.type).map(n => `tv:${n.mediaRecommendation.id}`),
    before: prequel ? { id: String(prequel.id), kind: 'tv', title: titleOf(prequel) } : null,
    add: { id: m.id, title: titleOf(m), cover, format: m.format, episodes: m.episodes, chapters: m.chapters, year, genres: m.genres, countryOfOrigin: m.countryOfOrigin },
  }
}

const TMDB_STATE = { Ended: 'finished', Released: 'finished', Canceled: 'stopped', Cancelled: 'stopped' }
export function fromTmdb(d, kind, realm, today = dayKey(new Date())) {
  const film = kind === 'movie'
  const from = film ? d.release_date : d.first_air_date
  const year = Number(from?.slice(0, 4)) || null
  const state = !from || from > today ? 'upcoming' : TMDB_STATE[d.status] || (film ? 'finished' : 'running')
  const next = d.next_episode_to_air?.air_date
  return {
    id: String(d.id), kind: film ? 'movie' : 'tv', film, year, state,
    title: (film ? d.title : d.name) || 'Untitled',
    cover: d.poster_path ? `https://image.tmdb.org/t/p/w500${d.poster_path}` : '',
    about: plain(d.overview),
    years: film ? String(year || '') : span(year, Number(d.last_air_date?.slice(0, 4)) || null, state),
    genres: (d.genres || []).map(g => g.name),
    themes: (d.keywords?.keywords || d.keywords?.results || []).slice(0, 5).map(k => k.name.charAt(0).toUpperCase() + k.name.slice(1)),
    makers: (film ? d.production_companies || [] : [...(d.created_by || []), ...(d.networks || [])]).map(c => c.name).slice(0, 2),
    format: film ? filmWord(realm) : 'Series',
    source: '',
    country: (d.origin_country?.length ? d.origin_country : (d.production_countries || []).map(c => c.iso_3166_1)).map(c => COUNTRY[c] || c).slice(0, 2).join(', '),
    volumes: null, seasons: film ? null : d.number_of_seasons || null,
    ...lengthOf(realm, { film, units: d.number_of_episodes, unitMinutes: film ? d.runtime : d.episode_run_time?.[0] || d.last_episode_to_air?.runtime, running: state === 'running' }),
    nextAt: next && next >= today ? new Date(`${next}T12:00:00`).getTime() : null,
    score: d.vote_count >= 5 && d.vote_average ? d.vote_average : null,
    followers: d.vote_count || 0,
    trusted: (d.vote_count || 0) >= (TRUST[realm] ?? 20),
    fans: (d.recommendations?.results || []).map(r => `${r.media_type === 'movie' || (!r.media_type && film) ? 'movie' : 'tv'}:${r.id}`),
    before: null,
    add: d,
  }
}

/** Resolves the titles in the order given; one that can't load becomes { id, kind, error: true }. */
export async function fetchCompare(realm, items) {
  if (!items.length) return []
  const lost = i => ({ id: String(i.id), kind: i.kind === 'movie' ? 'movie' : 'tv', error: true })
  if (isTmdbRealm(realm)) {
    return Promise.all(items.map(async i => {
      const { id, kind } = lost(i)
      try {
        const d = await withCache(`compare:tmdb2:${kind}:${id}`, DAY, async () => {
          const r = await safeFetch(`/api/tmdb?path=${kind}/${encodeURIComponent(id)}&append_to_response=keywords,recommendations`, 9000)
          if (!r) throw new Error('TMDB didn’t answer')
          return r
        })
        if (TMDB_RULES[realm].refuses?.(d)) return lost(i)
        return fromTmdb(d, kind, realm)
      } catch {
        return lost(i)
      }
    }))
  }
  // Sorted, so the same titles in another order are the same request
  const ids = items.map(i => Number(i.id)).filter(Number.isFinite).sort((a, b) => a - b)
  try {
    const data = await anilistFetchCached(ANILIST_QUERY, { ids }, { ttl: DAY })
    const byId = new Map((data?.Page?.media || []).map(m => [String(m.id), fromAniList(m, realm)]))
    return items.map(i => byId.get(String(i.id)) || lost(i))
  } catch {
    return items.map(lost)
  }
}
