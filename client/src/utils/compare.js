// Compare up to three titles side by side. Fetches the facts for each realm
// in one shape, and keeps the realm's current selection for this tab, so
// "Compare" on one Info page and then another builds up the same set.
import { anilistFetchCached } from './anilistClient'
import { withCache } from './apiCache'
import { safeFetch } from './tmdbSearch'
import { REALM_META, filmWord } from '../components/featureTheme'
import { isTmdbRealm } from './tmdbRules'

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
const ANILIST_QUERY = `
query ($ids: [Int]) {
  Page(perPage: 3) {
    media(id_in: $ids) {
      id type format status episodes chapters volumes duration source countryOfOrigin isAdult
      season seasonYear startDate { year month day } endDate { year month day }
      title { userPreferred english romaji }
      coverImage { large color }
      averageScore meanScore popularity favourites
      rankings { rank type allTime context }
      genres
      tags { name rank isMediaSpoiler }
      studios(isMain: true) { nodes { name } }
      staff(perPage: 6, sort: RELEVANCE) { edges { role node { name { full } } } }
    }
  }
}`

const FORMAT = { TV: 'TV series', TV_SHORT: 'TV short', MOVIE: 'Film', SPECIAL: 'Special', OVA: 'OVA', ONA: 'ONA', MUSIC: 'Music', MANGA: 'Manga', NOVEL: 'Light novel', ONE_SHOT: 'One-shot' }
const STATUS = { FINISHED: 'Finished', RELEASING: 'Releasing', NOT_YET_RELEASED: 'Not yet released', CANCELLED: 'Cancelled', HIATUS: 'On hiatus' }
const SOURCE = { ORIGINAL: 'Original', MANGA: 'Manga', LIGHT_NOVEL: 'Light novel', NOVEL: 'Novel', VISUAL_NOVEL: 'Visual novel', VIDEO_GAME: 'Video game', WEB_NOVEL: 'Web novel', WEB_COMIC: 'Webcomic', OTHER: 'Other' }
const COUNTRY = { JP: 'Japan', KR: 'South Korea', CN: 'China', TW: 'Taiwan', HK: 'Hong Kong', TH: 'Thailand', US: 'United States', GB: 'United Kingdom', CA: 'Canada', AU: 'Australia', NZ: 'New Zealand', IE: 'Ireland', PH: 'Philippines' }
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

const fuzzyDate = d => (d?.year ? [d.month ? MONTHS[d.month - 1] : '', d.year].filter(Boolean).join(' ') : '')
const isoDate = s => {
  if (!s) return ''
  const [y, m] = s.split('-').map(Number)
  return [m ? MONTHS[m - 1] : '', y].filter(Boolean).join(' ')
}
const hoursText = min => {
  if (!min) return ''
  const h = min / 60
  return h < 1 ? `${Math.round(min)} min` : `${h < 10 ? Math.round(h * 10) / 10 : Math.round(h)} h`
}

function fromAniList(m, realm) {
  const manga = realm === 'manga'
  const rank = (m.rankings || []).find(r => r.type === 'RATED' && r.allTime)
  const pop = (m.rankings || []).find(r => r.type === 'POPULAR' && r.allTime)
  const staff = m.staff?.edges || []
  const author = staff.filter(e => /story|original/i.test(e.role)).map(e => e.node?.name?.full).filter(Boolean)
  const art = staff.filter(e => /art/i.test(e.role)).map(e => e.node?.name?.full).filter(Boolean)
  const total = manga ? null : (m.episodes && m.duration ? m.episodes * m.duration : null)
  return {
    id: String(m.id), kind: 'tv',
    title: m.title?.english || m.title?.userPreferred || m.title?.romaji || 'Untitled',
    cover: m.coverImage?.large || '',
    adult: !!m.isAdult,
    facts: {
      format: FORMAT[m.format] || m.format || '',
      status: STATUS[m.status] || '',
      length: manga
        ? [m.chapters ? `${m.chapters} chapters` : '', m.volumes ? `${m.volumes} volumes` : ''].filter(Boolean).join(' · ')
        : (m.episodes ? `${m.episodes} episode${m.episodes === 1 ? '' : 's'}` : ''),
      episodeLength: !manga && m.duration ? `${m.duration} min` : '',
      totalTime: hoursText(total),
      aired: [fuzzyDate(m.startDate), m.endDate?.year && fuzzyDate(m.endDate) !== fuzzyDate(m.startDate) ? fuzzyDate(m.endDate) : ''].filter(Boolean).join(' – '),
      season: m.season && m.seasonYear ? `${m.season[0]}${m.season.slice(1).toLowerCase()} ${m.seasonYear}` : '',
      score: m.averageScore ? `${(m.averageScore / 10).toFixed(1)} / 10` : '',
      rank: rank ? `#${rank.rank}` : '',
      popularity: m.popularity ? m.popularity.toLocaleString() : '',
      popularRank: pop ? `#${pop.rank}` : '',
      favourites: m.favourites ? m.favourites.toLocaleString() : '',
      genres: (m.genres || []).join(', '),
      themes: (m.tags || []).filter(t => !t.isMediaSpoiler && t.rank >= 60).slice(0, 4).map(t => t.name).join(', '),
      maker: manga ? [...new Set([...author, ...art])].slice(0, 2).join(', ') : (m.studios?.nodes || []).map(s => s.name).slice(0, 2).join(', '),
      source: SOURCE[m.source] || '',
      country: COUNTRY[m.countryOfOrigin] || m.countryOfOrigin || '',
    },
    // Numbers for "best in row" highlights
    nums: {
      score: m.averageScore || null,
      popularity: m.popularity || null,
      favourites: m.favourites || null,
      rank: rank?.rank ?? null,
    },
  }
}

function fromTmdb(d, kind, realm) {
  const film = kind === 'movie'
  const runtime = film ? d.runtime : (d.episode_run_time || [])[0]
  const total = film ? d.runtime : (runtime && d.number_of_episodes ? runtime * d.number_of_episodes : null)
  return {
    id: String(d.id), kind,
    title: (film ? d.title : d.name) || 'Untitled',
    cover: d.poster_path ? `https://image.tmdb.org/t/p/w342${d.poster_path}` : '',
    adult: !!d.adult,
    facts: {
      format: film ? filmWord(realm) : 'Series',
      status: film ? (d.status || '') : (d.status === 'Returning Series' ? 'Airing' : d.status || ''),
      length: film ? '' : [d.number_of_seasons ? `${d.number_of_seasons} season${d.number_of_seasons === 1 ? '' : 's'}` : '', d.number_of_episodes ? `${d.number_of_episodes} episodes` : ''].filter(Boolean).join(' · '),
      episodeLength: runtime ? `${runtime} min` : '',
      totalTime: hoursText(total),
      aired: film ? isoDate(d.release_date) : [isoDate(d.first_air_date), d.last_air_date && d.last_air_date !== d.first_air_date ? isoDate(d.last_air_date) : ''].filter(Boolean).join(' – '),
      season: '',
      score: d.vote_count >= 5 && d.vote_average ? `${d.vote_average.toFixed(1)} / 10` : '',
      votes: d.vote_count ? d.vote_count.toLocaleString() : '',
      rank: '',
      popularity: d.popularity ? Math.round(d.popularity).toLocaleString() : '',
      popularRank: '',
      favourites: '',
      genres: (d.genres || []).map(g => g.name).join(', '),
      themes: '',
      maker: film
        ? (d.production_companies || []).map(c => c.name).slice(0, 2).join(', ')
        : [...(d.networks || []).map(n => n.name).slice(0, 2)].join(', '),
      creators: (d.created_by || []).map(c => c.name).slice(0, 2).join(', '),
      source: '',
      country: (d.origin_country || d.production_countries?.map(c => c.iso_3166_1) || []).map(c => COUNTRY[c] || c).slice(0, 2).join(', '),
      language: d.original_language ? (new Intl.DisplayNames(['en'], { type: 'language' }).of(d.original_language) || d.original_language) : '',
    },
    nums: {
      score: d.vote_count >= 5 ? d.vote_average : null,
      popularity: d.popularity || null,
      votes: d.vote_count || null,
    },
  }
}

/** Resolves the titles in the order given; a title that can't load becomes { id, kind, error: true }. */
export async function fetchCompare(realm, items) {
  if (!items.length) return []
  if (isTmdbRealm(realm)) {
    return Promise.all(items.map(async ({ id, kind }) => {
      const k = kind === 'movie' ? 'movie' : 'tv'
      try {
        const d = await withCache(`compare:tmdb:${k}:${id}`, DAY, async () => {
          const r = await safeFetch(`/api/tmdb?path=${k}/${encodeURIComponent(id)}`, 9000)
          if (!r) throw new Error('TMDB didn’t answer')
          return r
        })
        return fromTmdb(d, k, realm)
      } catch {
        return { id: String(id), kind: k, error: true }
      }
    }))
  }
  const ids = items.map(i => Number(i.id)).filter(Number.isFinite)
  try {
    const data = await anilistFetchCached(ANILIST_QUERY, { ids }, { ttl: DAY })
    const byId = new Map((data?.Page?.media || []).map(m => [String(m.id), fromAniList(m, realm)]))
    return items.map(i => byId.get(String(i.id)) || { id: String(i.id), kind: 'tv', error: true })
  } catch {
    return items.map(i => ({ id: String(i.id), kind: 'tv', error: true }))
  }
}

/** The rows to show for a realm: [key, label, best?] — best: 'high' | 'low'. */
export function compareRows(realm) {
  if (isTmdbRealm(realm)) {
    return [
      ['format', 'Type'], ['status', 'Status'], ['length', 'Length'], ['episodeLength', 'Episode length'],
      ['totalTime', 'Total time'], ['aired', 'Aired'], ['score', 'TMDB score', 'score'], ['votes', 'Votes', 'votes'],
      ['popularity', 'Popularity', 'popularity'], ['genres', 'Genres'], ['maker', 'Network / studio'],
      ['creators', 'Created by'], ['country', 'Country'], ['language', 'Language'],
    ]
  }
  const manga = realm === 'manga'
  return [
    ['format', 'Format'], ['status', 'Status'], ['length', 'Length'],
    ...(manga ? [] : [['episodeLength', 'Episode length'], ['totalTime', 'Total time'], ['season', 'Season']]),
    ['aired', manga ? 'Published' : 'Aired'], ['score', 'AniList score', 'score'], ['rank', 'Top rated rank', 'rank'],
    ['popularity', manga ? 'Readers' : 'Members', 'popularity'], ['popularRank', 'Popularity rank'],
    ['favourites', 'Favourites', 'favourites'], ['genres', 'Genres'], ['themes', 'Themes'],
    ['maker', manga ? 'Author / artist' : 'Studio'], ['source', 'Source'], ['country', 'Country'],
  ]
}
