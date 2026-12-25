// AniList requests for Valhalla's newer pages and panels: characters,
// people, the Dashboard spotlight and Coming soon, and community
// recommendations.
//
// Every call goes through the shared, throttled `anilistFetchCached`
// (AniList allows ~30 requests a minute for the whole app), so a page
// visited twice costs nothing. Public lists are also kept on this device
// (`persist`) so they show at once next time.
import { anilistFetchCached } from '../../utils/anilistClient'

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
  volumes
  genres
  startDate { year month day }
  isAdult
`

const DETAIL_PAGE = 25

// ── Character ────────────────────────────────────────────────────────────────
const characterQuery = withInfo => `
  query ($id: Int, $page: Int) {
    Character(id: $id) {
      id
      ${withInfo ? `
      name { full native alternative alternativeSpoiler }
      image { large }
      description(asHtml: false)
      gender age bloodType
      dateOfBirth { year month day }
      favourites` : ''}
      media(type: MANGA, sort: [POPULARITY_DESC], page: $page, perPage: ${DETAIL_PAGE}) {
        pageInfo { hasNextPage }
        edges { characterRole node { ${CARD_FIELDS} } }
      }
    }
  }
`

const pageOf = (list, toItem) => ({
  items: (list?.edges || []).filter(e => e?.node).map(toItem),
  hasNext: !!list?.pageInfo?.hasNextPage,
})
const appearances = c => pageOf(c?.media, e => ({ media: e.node, role: e.characterRole }))

/** Resolves { character, works: { items, hasNext } }, or null when AniList has no such id. */
export async function fetchCharacter(id) {
  const { Character: c } = reached(await anilistFetchCached(characterQuery(true), { id: Number(id), page: 1 }, { ttl: 6 * HOUR }))
  return c ? { character: c, works: appearances(c) } : null
}

/** One more page of a character's manga. */
export async function fetchCharacterMedia(id, page) {
  return appearances(reached(await anilistFetchCached(characterQuery(false), { id: Number(id), page }, { ttl: 6 * HOUR })).Character)
}

// ── Person (staff) ───────────────────────────────────────────────────────────
const staffQuery = withInfo => `
  query ($id: Int, $page: Int) {
    Staff(id: $id) {
      id
      ${withInfo ? `
      name { full native alternative }
      image { large }
      description(asHtml: false)
      primaryOccupations
      gender age bloodType languageV2
      dateOfBirth { year month day }
      dateOfDeath { year month day }
      yearsActive
      homeTown
      favourites` : ''}
      staffMedia(type: MANGA, sort: [POPULARITY_DESC], page: $page, perPage: ${DETAIL_PAGE}) {
        pageInfo { hasNextPage }
        edges { staffRole node { ${CARD_FIELDS} } }
      }
    }
  }
`

const credits = p => pageOf(p?.staffMedia, e => ({ media: e.node, roles: e.staffRole ? [e.staffRole] : [] }))

/** Resolves { person, works: { items, hasNext } }, or null when AniList has no such id. */
export async function fetchPerson(id) {
  const { Staff: p } = reached(await anilistFetchCached(staffQuery(true), { id: Number(id), page: 1 }, { ttl: 6 * HOUR }))
  return p ? { person: p, works: credits(p) } : null
}

/** One more page of a person's manga. */
export async function fetchPersonMedia(id, page) {
  return credits(reached(await anilistFetchCached(staffQuery(false), { id: Number(id), page }, { ttl: 6 * HOUR })).Staff)
}

// `anilistFetchCached` resolves null when AniList couldn't be reached; turn
// that into a rejection so pages show their error and Retry instead of an
// empty list.
function reached(d) {
  if (!d) throw new Error('AniList could not be reached')
  return d
}

// ── Dashboard: spotlight + Coming soon, in one request ───────────────────────
const DASH_EXTRA_QUERY = `
  query {
    spotlight: Page(perPage: 12) {
      media(type: MANGA, format_not_in: [NOVEL], status_not: NOT_YET_RELEASED, isAdult: false, sort: [TRENDING_DESC]) {
        ${CARD_FIELDS}
        bannerImage
        description(asHtml: false)
      }
    }
    upcoming: Page(perPage: 24) {
      media(type: MANGA, format_not_in: [NOVEL], status: NOT_YET_RELEASED, isAdult: false, sort: [POPULARITY_DESC]) {
        ${CARD_FIELDS}
      }
    }
  }
`

export function fetchDashboardExtras() {
  return anilistFetchCached(DASH_EXTRA_QUERY, {}, { ttl: 3 * HOUR, persist: true })
    .then(d => {
      reached(d)
      return { spotlight: d.spotlight?.media || [], upcoming: d.upcoming?.media || [] }
    })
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
