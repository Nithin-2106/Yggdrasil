// AniList requests for Valhalla's newer pages and panels: characters,
// people, and community recommendations.
//
// Every call goes through the shared, throttled `anilistFetchCached`
// (AniList allows ~30 requests a minute for the whole app), so a page
// visited twice costs nothing. Public lists are also kept on this device
// (`persist`) so they show at once next time.
import { anilistFetchCached, isOffered } from '../../utils/anilistClient'
import { visibleMedia } from './extraUtil'
import { firstPage, morePages, readPages } from '../../components/profile/anilistPages'

const MIN = 60 * 1000
const HOUR = 60 * MIN

// The fields a cover card needs (same names as the rest of Valhalla).
const CARD_FIELDS = `
  id
  title { english romaji native }
  coverImage { medium large extraLarge color }
  format
  status
  countryOfOrigin
  averageScore
  popularity
  chapters
  genres
  startDate { year month day }
  isAdult
`

// ── Character ────────────────────────────────────────────────────────────────
const characterMedia = page => `media(type: MANGA, sort: [POPULARITY_DESC, ID], page: ${page}, perPage: 25) {
  pageInfo { hasNextPage }
  edges { characterRole node { ${CARD_FIELDS} } }
}`
const CHARACTER_QUERY = `
  query ($id: Int) {
    Character(id: $id) {
      id
      name { full native alternative alternativeSpoiler }
      image { large }
      description(asHtml: false)
      gender age bloodType
      dateOfBirth { year month day }
      favourites
      ${characterMedia(1)}
    }
  }
`

const appearances = edges => edges.filter(e => e?.node).map(e => ({ media: e.node, role: e.characterRole }))

/** Resolves { character, works: { items, next } }, or null when AniList has no such id. */
export async function fetchCharacter(id) {
  const { Character: c } = reached(await anilistFetchCached(CHARACTER_QUERY, { id: Number(id) }, { ttl: 6 * HOUR }))
  return c ? { character: c, works: firstPage(c.media, appearances) } : null
}

/** More of a character's manga, from a page on. */
export async function fetchCharacterMedia(id, from) {
  const d = reached(await anilistFetchCached(`query ($id: Int) { Character(id: $id) { id ${morePages(characterMedia, from)} } }`, { id: Number(id) }, { ttl: 6 * HOUR }))
  return readPages(d.Character, appearances, from)
}

// ── Person (staff) ───────────────────────────────────────────────────────────
const staffMedia = page => `staffMedia(type: MANGA, sort: [POPULARITY_DESC, ID], page: ${page}, perPage: 25) {
  pageInfo { hasNextPage }
  edges { staffRole node { ${CARD_FIELDS} } }
}`
const STAFF_QUERY = `
  query ($id: Int) {
    Staff(id: $id) {
      id
      name { full native alternative }
      image { large }
      description(asHtml: false)
      primaryOccupations
      gender age bloodType languageV2
      dateOfBirth { year month day }
      dateOfDeath { year month day }
      yearsActive
      homeTown
      favourites
      ${staffMedia(1)}
    }
  }
`

const credits = edges => edges.filter(e => e?.node).map(e => ({ media: e.node, roles: e.staffRole ? [e.staffRole] : [] }))

/** Resolves { person, works: { items, next } }, or null when AniList has no such id. */
export async function fetchPerson(id) {
  const { Staff: p } = reached(await anilistFetchCached(STAFF_QUERY, { id: Number(id) }, { ttl: 6 * HOUR }))
  return p ? { person: p, works: firstPage(p.staffMedia, credits) } : null
}

/** More of a person's manga, from a page on. */
export async function fetchPersonMedia(id, from) {
  const d = reached(await anilistFetchCached(`query ($id: Int) { Staff(id: $id) { id ${morePages(staffMedia, from)} } }`, { id: Number(id) }, { ttl: 6 * HOUR }))
  return readPages(d.Staff, credits, from)
}

// `anilistFetchCached` resolves null when AniList couldn't be reached; turn
// that into a rejection so pages show their error and Retry instead of an
// empty list.
function reached(d) {
  if (!d) throw new Error('AniList could not be reached')
  return d
}

// ── Info: community recommendations ─────────────────────────────────────────
const RECS_QUERY = `
  query ($id: Int) {
    Media(id: $id) {
      id
      recommendations(sort: [RATING_DESC], perPage: 25) {
        nodes { rating mediaRecommendation { ${CARD_FIELDS} type } }
      }
    }
  }
`

export function fetchRecommendations(id) {
  return anilistFetchCached(RECS_QUERY, { id }, { ttl: 12 * HOUR })
    .then(d => reached(d).Media?.recommendations?.nodes || [])
}

// ── Dashboard: recommendations for the titles you rated highest ─────────────
const LIKED_QUERY = `
  query ($ids: [Int]) {
    Page(perPage: 3) {
      media(id_in: $ids, type: MANGA) {
        id
        recommendations(sort: RATING_DESC, perPage: 20) {
          nodes { rating mediaRecommendation { ${CARD_FIELDS} } }
        }
      }
    }
  }
`

/** For each id its best recommendations: no novels or erotic titles. */
export async function fetchLiked(ids) {
  // (kept in memory only: what is asked for tells what you like)
  const d = reached(await anilistFetchCached(LIKED_QUERY, { ids }, { ttl: HOUR }))
  const byId = new Map((d.Page?.media || []).map(m => [m.id, m]))
  return ids.map(id => visibleMedia((byId.get(id)?.recommendations?.nodes || [])
    .filter(n => n?.mediaRecommendation && n.mediaRecommendation.format !== 'NOVEL' && !n.mediaRecommendation.isAdult && isOffered(n.mediaRecommendation) && (n.rating ?? 0) > 0)
    .map(n => n.mediaRecommendation)))
}
