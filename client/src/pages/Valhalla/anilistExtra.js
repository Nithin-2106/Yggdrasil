// AniList requests for Valhalla's newer pages and panels: characters,
// people, rankings, the Dashboard spotlight and Coming soon, community
// recommendations and the Search page's people results.
//
// Every call goes through the shared, throttled `anilistFetchCached`
// (AniList allows ~30 requests a minute for the whole app), so a page
// visited twice costs nothing. Public lists are also kept on this device
// (`persist`) so they show at once next time.
import { anilistFetchCached } from '../../utils/anilistClient'
import { searchMangaPage } from '../../utils/anilistSearch'
import { rankResults, cleanSearchTerm, PERSON_RANK } from '../../utils/searchRank'

const MIN = 60 * 1000
const HOUR = 60 * MIN

// The fields a cover card needs (same names as the rest of Valhalla).
export const CARD_FIELDS = `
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
      favourites
      siteUrl` : ''}
      media(type: MANGA, sort: [POPULARITY_DESC], page: $page, perPage: ${DETAIL_PAGE}) {
        pageInfo { hasNextPage }
        edges { characterRole node { ${CARD_FIELDS} } }
      }
    }
  }
`

/** A character (page 1 includes the profile; later pages only appearances). */
export function fetchCharacter(id, page = 1) {
  return anilistFetchCached(characterQuery(page === 1), { id, page }, { ttl: 6 * HOUR, persist: page === 1 })
    .then(d => d?.Character || null)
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
      gender age
      dateOfBirth { year month day }
      dateOfDeath { year month day }
      yearsActive
      homeTown
      favourites
      siteUrl` : ''}
      staffMedia(type: MANGA, sort: [POPULARITY_DESC], page: $page, perPage: ${DETAIL_PAGE}) {
        pageInfo { hasNextPage }
        edges { staffRole node { ${CARD_FIELDS} } }
      }
    }
  }
`

export function fetchStaff(id, page = 1) {
  return anilistFetchCached(staffQuery(page === 1), { id, page }, { ttl: 6 * HOUR, persist: page === 1 })
    .then(d => d?.Staff || null)
}

// `anilistFetchCached` resolves null when AniList couldn't be reached; turn
// that into a rejection so pages show their error and Retry instead of an
// empty list.
function reached(d) {
  if (!d) throw new Error('AniList could not be reached')
  return d
}

// ── Rankings ─────────────────────────────────────────────────────────────────
export const RANKINGS_PER_PAGE = 50

const RANKINGS_QUERY = `
  query ($page: Int, $sort: [MediaSort], $country: CountryCode, $genre: String, $adult: Boolean) {
    Page(page: $page, perPage: ${RANKINGS_PER_PAGE}) {
      pageInfo { hasNextPage }
      media(
        type: MANGA
        format_not_in: [NOVEL]
        status_not: NOT_YET_RELEASED
        sort: $sort
        countryOfOrigin: $country
        genre: $genre
        isAdult: $adult
      ) {
        ${CARD_FIELDS}
        staff(perPage: 3, sort: [RELEVANCE]) { edges { role node { id name { full } } } }
      }
    }
  }
`

/** One page of a ranking: `{ media, hasNextPage }`. */
export function fetchRankings({ sort, country, genre, includeAdult }, page) {
  const vars = { page, sort: [sort, 'ID_DESC'] }
  if (country) vars.country = country
  if (genre) vars.genre = genre
  if (!includeAdult) vars.adult = false
  return anilistFetchCached(RANKINGS_QUERY, vars, { ttl: 30 * MIN, persist: page === 1 })
    .then(d => {
      reached(d)
      return { media: d.Page?.media || [], hasNextPage: !!d.Page?.pageInfo?.hasNextPage }
    })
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
  return anilistFetchCached(RECS_QUERY, { id }, { ttl: 12 * HOUR, persist: true })
    .then(d => reached(d).Media?.recommendations?.nodes || [])
}

// ── Search: characters and people, one aliased request ──────────────────────
const PEOPLE_QUERY = `
  query ($q: String) {
    characters: Page(perPage: 20) {
      characters(search: $q, sort: [SEARCH_MATCH, FAVOURITES_DESC]) {
        id
        name { full native alternative }
        image { medium large }
        favourites
        media(type: MANGA, sort: [POPULARITY_DESC], perPage: 1) { nodes { id title { english romaji } isAdult } }
      }
    }
    staff: Page(perPage: 20) {
      staff(search: $q, sort: [SEARCH_MATCH, FAVOURITES_DESC]) {
        id
        name { full native alternative }
        image { medium large }
        primaryOccupations
        favourites
        staffMedia(type: MANGA, sort: [POPULARITY_DESC], perPage: 1) { nodes { id title { english romaji } isAdult } }
      }
    }
  }
`

/**
 * Characters and people matching a search, keeping only those with at
 * least one manga to their name (an anime-only voice actor has no works
 * here), best name match first: `{ characters, staff }`. Rejects when
 * AniList couldn't be reached, so the page can offer Retry.
 */
export function searchPeople(query) {
  const q = cleanSearchTerm(query)
  if (!q) return Promise.resolve({ characters: [], staff: [] })
  return anilistFetchCached(PEOPLE_QUERY, { q }, { ttl: 10 * MIN })
    .then(d => {
      if (!d) throw new Error('AniList could not be reached')
      return {
        characters: rankResults(q, (d.characters?.characters || []).filter(c => c?.media?.nodes?.length), PERSON_RANK).slice(0, 12),
        staff:      rankResults(q, (d.staff?.staff || []).filter(s => s?.staffMedia?.nodes?.length), PERSON_RANK).slice(0, 12),
      }
    })
}

// ── Search: trending titles for the empty page ──────────────────────────────
const TRENDING_QUERY = `
  query ($adult: Boolean) {
    Page(perPage: 18) {
      media(type: MANGA, format_not_in: [NOVEL], status_not: NOT_YET_RELEASED, isAdult: $adult, sort: [TRENDING_DESC]) { ${CARD_FIELDS} }
    }
  }
`

export function fetchTrendingNow(includeAdult) {
  return anilistFetchCached(TRENDING_QUERY, includeAdult ? {} : { adult: false }, { ttl: HOUR, persist: true })
    .then(d => reached(d).Page?.media || [])
}

// ── Compare: title search for the picker ────────────────────────────────────
// The same search as the Search page (ranked, with looser retries), first
// eight. Rejects when AniList couldn't be reached.
export async function searchForCompare(q, includeAdult) {
  const res = await searchMangaPage(q, { includeAdult: !!includeAdult, page: 1 })
  if (!res) throw new Error('AniList could not be reached')
  return res.media.slice(0, 8)
}
