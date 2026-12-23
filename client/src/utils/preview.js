// Short summaries of a title for the hover preview (and anything else that
// needs "the gist" of a title from just its id). Kept for a day while the
// app is open, so hovering the same card twice costs nothing.
import { anilistFetchCached } from './anilistClient'
import { withCache } from './apiCache'
import { safeFetch } from './tmdbSearch'
import { isTmdbRealm } from './tmdbRules'
import { REALM_KEYS, REALM_META, filmWord } from '../components/featureTheme'

const DAY = 24 * 60 * 60 * 1000

const MEDIA_QUERY = `
query ($id: Int) {
  Media(id: $id) {
    id type format status episodes chapters volumes duration seasonYear startDate { year }
    title { userPreferred english }
    coverImage { large color }
    averageScore popularity genres isAdult
    description(asHtml: false)
    studios(isMain: true) { nodes { name } }
    staff(perPage: 1, sort: RELEVANCE) { edges { role node { name { full } } } }
    nextAiringEpisode { episode airingAt }
  }
}`

const FORMAT = { TV: 'TV', TV_SHORT: 'TV Short', MOVIE: 'Film', SPECIAL: 'Special', OVA: 'OVA', ONA: 'ONA', MUSIC: 'Music', MANGA: 'Manga', NOVEL: 'Novel', ONE_SHOT: 'One-shot' }
const STATUS = { FINISHED: 'Finished', RELEASING: 'Airing', NOT_YET_RELEASED: 'Upcoming', CANCELLED: 'Cancelled', HIATUS: 'On hiatus' }

/** Plain text from AniList/TMDB descriptions: no tags, no source notes. */
export function plainText(s) {
  if (!s) return ''
  return String(s)
    .replace(/<br\s*\/?>/gi, ' ')
    .replace(/<[^>]+>/g, '')
    .replace(/\(Source:[^)]*\)/gi, '')
    .replace(/&quot;/g, '"').replace(/&#039;|&apos;/g, '’').replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ')
    .trim()
}

function fromAniList(m, realm) {
  if (!m) return null
  const manga = realm === 'manga'
  const count = manga
    ? (m.chapters ? `${m.chapters} ch` : m.volumes ? `${m.volumes} vol` : '')
    : (m.episodes ? `${m.episodes} ep${m.episodes === 1 ? '' : 's'}` : '')
  const maker = manga
    ? m.staff?.edges?.[0]?.node?.name?.full
    : m.studios?.nodes?.[0]?.name
  return {
    realm,
    title: m.title?.english || m.title?.userPreferred || 'Untitled',
    cover: m.coverImage?.large || '',
    color: m.coverImage?.color || null,
    year: m.seasonYear || m.startDate?.year || null,
    format: FORMAT[m.format] || m.format || '',
    status: (manga && m.status === 'RELEASING' ? 'Publishing' : STATUS[m.status]) || '',
    count,
    score: m.averageScore ? m.averageScore / 10 : null,
    genres: (m.genres || []).slice(0, 3),
    maker: maker || '',
    synopsis: plainText(m.description),
    adult: !!m.isAdult,
    next: m.nextAiringEpisode ? { ep: m.nextAiringEpisode.episode, at: m.nextAiringEpisode.airingAt * 1000 } : null,
  }
}

function fromTmdb(d, kind, realm) {
  if (!d) return null
  const film = kind === 'movie'
  const date = film ? d.release_date : d.first_air_date
  return {
    realm,
    title: (film ? d.title : d.name) || 'Untitled',
    cover: d.poster_path ? `https://image.tmdb.org/t/p/w342${d.poster_path}` : '',
    color: null,
    year: date ? Number(date.slice(0, 4)) : null,
    format: film ? filmWord(realm) : 'Series',
    status: film ? '' : (d.status === 'Returning Series' ? 'Airing' : d.status === 'Ended' ? 'Finished' : d.status || ''),
    count: film
      ? (d.runtime ? `${d.runtime} min` : '')
      : [d.number_of_seasons > 1 ? `${d.number_of_seasons} seasons` : '', d.number_of_episodes ? `${d.number_of_episodes} eps` : ''].filter(Boolean).join(' · '),
    score: d.vote_count >= 5 && d.vote_average ? Math.round(d.vote_average * 10) / 10 : null,
    genres: (d.genres || []).map(g => g.name).slice(0, 3),
    maker: film ? '' : (d.networks?.[0]?.name || ''),
    synopsis: plainText(d.overview),
    adult: !!d.adult,
    next: d.next_episode_to_air?.air_date ? { ep: d.next_episode_to_air.episode_number, at: Date.parse(`${d.next_episode_to_air.air_date}T12:00:00`) } : null,
  }
}

/** `kind` is 'tv' or 'movie', for the realms on TMDB. Resolves a summary or null. */
export function fetchPreview(realm, id, kind = 'tv') {
  if (id == null || id === '') return Promise.resolve(null)
  if (isTmdbRealm(realm)) {
    const k = kind === 'movie' ? 'movie' : 'tv'
    return withCache(`preview:tmdb:${realm}:${k}:${id}`, DAY, async () => {
      const d = await safeFetch(`/api/tmdb?path=${k}/${encodeURIComponent(id)}`, 8000)
      if (!d) throw new Error('TMDB didn’t answer')
      return fromTmdb(d, k, realm)
    })
  }
  const n = Number(id)
  if (!Number.isFinite(n)) return Promise.resolve(null)
  return anilistFetchCached(MEDIA_QUERY, { id: n }, { ttl: DAY })
    .then(data => fromAniList(data?.Media, realm))
}

const REALM_OF_PATH = Object.fromEntries(REALM_KEYS.map(r => [REALM_META[r].path, r]))

/**
 * The title a link points at, or null: `/alfheim?page=Info&id=1` or an
 * element with `data-preview="anime:1"` / `data-preview="drama:1396:movie"`.
 */
export function previewTarget(el) {
  if (!el) return null
  const data = el.getAttribute?.('data-preview')
  if (data) {
    const [realm, id, kind] = data.split(':')
    return REALM_KEYS.includes(realm) && id ? { realm, id, kind: kind || 'tv' } : null
  }
  const href = el.getAttribute?.('href')
  if (!href) return null
  let url
  try { url = new URL(href, window.location.origin) } catch { return null }
  if (url.origin !== window.location.origin) return null
  const realm = REALM_OF_PATH[`/${url.pathname.replace(/^\/+|\/+$/g, '')}`]
  if (!realm || url.searchParams.get('page') !== 'Info') return null
  const id = url.searchParams.get('id')
  return id ? { realm, id, kind: url.searchParams.get('kind') === 'movie' ? 'movie' : 'tv' } : null
}
