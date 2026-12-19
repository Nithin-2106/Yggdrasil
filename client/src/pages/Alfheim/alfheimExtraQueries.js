// AniList lookups for Alfheim's newer pages. Every call is ONE request
// through the shared, rate-limited client (several blocks under aliases
// where a page needs more than one list), cached in memory, and public lists
// (rankings, shelves, the Dashboard spotlight) are also kept on the device
// so they show again after a reload. Per-title / per-person lookups stay in
// memory only, so no browsing history is left behind.
// Adult titles are always left out.
import { anilistFetchCached } from '../../utils/anilistClient'
import { currentSeason } from './extrasUtil'

const HOUR = 60 * 60 * 1000
const DAY = 24 * HOUR

// The fields a title card needs (also enough for the quick "add" actions)
const CARD = `
  id
  title { english romaji native }
  coverImage { medium large extraLarge color }
  format
  status
  episodes
  averageScore
  popularity
  genres
  season
  seasonYear
  startDate { year month day }
  isAdult
`

async function run(query, variables, opts) {
  const data = await anilistFetchCached(query, variables, opts)
  if (!data) throw new Error('AniList could not be reached')
  return data
}

const clean = list => (list || []).filter(m => m && !m.isAdult)

// ── Character page ─────────────────────────────────────────────────────────
const CHAR_MEDIA = `
  media(type: ANIME, sort: [POPULARITY_DESC, ID], page: $page, perPage: 24) {
    pageInfo { hasNextPage }
    edges {
      characterRole
      node { ${CARD} }
      jp: voiceActors(language: JAPANESE, sort: [RELEVANCE, ID]) { id name { full native } image { medium large } }
      en: voiceActors(language: ENGLISH, sort: [RELEVANCE, ID]) { id name { full native } image { medium large } }
    }
  }
`

function characterMedia(media) {
  const edges = (media?.edges || []).filter(e => e?.node && !e.node.isAdult)
  return {
    items: edges.map(e => ({ role: e.characterRole, media: e.node, jp: e.jp || [], en: e.en || [] })),
    hasNext: !!media?.pageInfo?.hasNextPage,
  }
}

/** Resolves { character, appearances: { items, hasNext } }; character is null when AniList has no such id. */
export async function fetchCharacter(id) {
  const data = await run(`
    query ($id: Int, $page: Int) {
      Character(id: $id) {
        id
        name { full native alternative alternativeSpoiler }
        image { large }
        description(asHtml: false)
        gender
        age
        bloodType
        dateOfBirth { year month day }
        favourites
        ${CHAR_MEDIA}
      }
    }`, { id: Number(id), page: 1 }, { ttl: 6 * HOUR })
  const c = data.Character
  if (!c) return { character: null, appearances: { items: [], hasNext: false } }
  const { media, ...character } = c
  return { character, appearances: characterMedia(media) }
}

/** One more page of a character's anime. */
export async function fetchCharacterMedia(id, page) {
  const data = await run(`
    query ($id: Int, $page: Int) {
      Character(id: $id) { id ${CHAR_MEDIA} }
    }`, { id: Number(id), page }, { ttl: 6 * HOUR })
  return characterMedia(data.Character?.media)
}

// ── Person (staff) page ────────────────────────────────────────────────────
const STAFF_ROLES = `
  staffMedia(type: ANIME, sort: [START_DATE_DESC, ID], page: $rp, perPage: 25) {
    pageInfo { hasNextPage }
    edges { staffRole node { ${CARD} } }
  }
`
const STAFF_VOICED = `
  characterMedia(sort: [START_DATE_DESC, ID], page: $cp, perPage: 25) {
    pageInfo { hasNextPage }
    edges {
      characterRole
      node { ${CARD} type }
      characters { id name { full } image { medium large } }
    }
  }
`

// The same title can appear several times (one row per role): one item each
function staffRoles(list) {
  const out = []
  const byId = new Map()
  for (const e of list?.edges || []) {
    if (!e?.node || e.node.isAdult) continue
    const had = byId.get(e.node.id)
    if (had) { if (e.staffRole && !had.roles.includes(e.staffRole)) had.roles.push(e.staffRole); continue }
    const item = { media: e.node, roles: e.staffRole ? [e.staffRole] : [] }
    byId.set(e.node.id, item)
    out.push(item)
  }
  return { items: out, hasNext: !!list?.pageInfo?.hasNextPage }
}

function voicedRoles(list) {
  const items = []
  for (const e of list?.edges || []) {
    if (!e?.node || e.node.isAdult || (e.node.type && e.node.type !== 'ANIME')) continue
    for (const ch of e.characters || []) {
      if (ch?.id) items.push({ character: ch, role: e.characterRole, media: e.node })
    }
  }
  return { items, hasNext: !!list?.pageInfo?.hasNextPage }
}

/** Resolves { person, roles: {items, hasNext}, voiced: {items, hasNext} }; person null when unknown. */
export async function fetchPerson(id) {
  const data = await run(`
    query ($id: Int, $rp: Int, $cp: Int) {
      Staff(id: $id) {
        id
        name { full native alternative }
        image { large }
        description(asHtml: false)
        primaryOccupations
        gender
        age
        bloodType
        dateOfBirth { year month day }
        dateOfDeath { year month day }
        yearsActive
        homeTown
        languageV2
        favourites
        ${STAFF_ROLES}
        ${STAFF_VOICED}
      }
    }`, { id: Number(id), rp: 1, cp: 1 }, { ttl: 6 * HOUR })
  const s = data.Staff
  if (!s) return { person: null, roles: { items: [], hasNext: false }, voiced: { items: [], hasNext: false } }
  const { staffMedia, characterMedia: cm, ...person } = s
  return { person, roles: staffRoles(staffMedia), voiced: voicedRoles(cm) }
}

export async function fetchPersonRoles(id, page) {
  const data = await run(`query ($id: Int, $rp: Int) { Staff(id: $id) { id ${STAFF_ROLES} } }`, { id: Number(id), rp: page }, { ttl: 6 * HOUR })
  return staffRoles(data.Staff?.staffMedia)
}

export async function fetchPersonVoiced(id, page) {
  const data = await run(`query ($id: Int, $cp: Int) { Staff(id: $id) { id ${STAFF_VOICED} } }`, { id: Number(id), cp: page }, { ttl: 6 * HOUR })
  return voicedRoles(data.Staff?.characterMedia)
}

// ── Rankings ───────────────────────────────────────────────────────────────
export const RANK_PER_PAGE = 50

export const RANK_TABS = [
  { key: 'top',     label: 'Top rated',    short: 'Top',       rune: 'ᛏ' },
  { key: 'popular', label: 'Most popular', short: 'Popular',   rune: 'ᚦ' },
  { key: 'season',  label: 'Top this season', short: 'Season', rune: 'ᚹ' },
  { key: 'year',    label: 'Top this year', short: 'Year',     rune: 'ᛃ' },
]

// Same keys as Browse's format filter, so links between them agree
export const RANK_FORMATS = [
  { key: 'tv',      label: 'Series',  formats: ['TV', 'TV_SHORT', 'ONA'] },
  { key: 'movie',   label: 'Movie',   formats: ['MOVIE'] },
  { key: 'ova',     label: 'OVA',     formats: ['OVA'] },
  { key: 'special', label: 'Special', formats: ['SPECIAL'] },
]

// AniList's genres (adult-only ones left out), as in Browse
export const GENRES = [
  'Action', 'Adventure', 'Comedy', 'Drama', 'Ecchi', 'Fantasy', 'Horror', 'Mahou Shoujo', 'Mecha',
  'Music', 'Mystery', 'Psychological', 'Romance', 'Sci-Fi', 'Slice of Life', 'Sports', 'Supernatural', 'Thriller',
]

/** One page of a ranking: { items, hasNext }. */
export async function fetchRankings({ tab = 'top', genre = '', format = '', length = '', status = '' }, page = 1) {
  const decl = ['$page: Int']
  const args = []
  const vars = { page }
  let sort = 'SCORE_DESC'
  if (tab === 'popular') sort = 'POPULARITY_DESC'
  if (tab === 'season' || tab === 'year') {
    const { season, year } = currentSeason()
    decl.push('$year: Int'); args.push('seasonYear: $year'); vars.year = year
    if (tab === 'season') { decl.push('$season: MediaSeason'); args.push('season: $season'); vars.season = season }
  }
  if (tab === 'top' || tab === 'popular') args.push('status_not: NOT_YET_RELEASED')
  if (genre) { decl.push('$genre: String'); args.push('genre: $genre'); vars.genre = genre }
  const f = RANK_FORMATS.find(x => x.key === format)
  if (f) args.push(`format_in: [${f.formats.join(', ')}]`)
  if (length === 'short') args.push('episodes_lesser: 14')
  if (status === 'finished') args.push('status: FINISHED')
  // ID last keeps ties in one order, so nothing repeats across pages
  const query = `
    query (${decl.join(', ')}) {
      Page(page: $page, perPage: ${RANK_PER_PAGE}) {
        pageInfo { hasNextPage }
        media(type: ANIME, isAdult: false, format_not_in: [MUSIC], sort: [${sort === 'POPULARITY_DESC' ? 'POPULARITY_DESC, SCORE_DESC' : 'SCORE_DESC, POPULARITY_DESC'}, ID] ${args.join(' ')}) {
          ${CARD}
          studios(isMain: true) { nodes { name } }
        }
      }
    }`
  const data = await run(query, vars, { ttl: 2 * HOUR, persist: page === 1 })
  return { items: clean(data.Page?.media), hasNext: !!data.Page?.pageInfo?.hasNextPage }
}

// ── Dashboard: spotlight + coming soon (one request) ───────────────────────
export async function fetchDashboardExtras() {
  const data = await run(`
    query {
      spotlight: Page(page: 1, perPage: 12) {
        media(type: ANIME, sort: [TRENDING_DESC], status_not: NOT_YET_RELEASED, isAdult: false, format_not_in: [MUSIC]) {
          ${CARD}
          bannerImage
          description(asHtml: false)
        }
      }
      soon: Page(page: 1, perPage: 24) {
        media(type: ANIME, sort: [POPULARITY_DESC], status: NOT_YET_RELEASED, isAdult: false, format_not_in: [MUSIC]) {
          ${CARD}
          nextAiringEpisode { airingAt episode }
        }
      }
    }`, {}, { ttl: 3 * HOUR, persist: true })
  return { spotlight: clean(data.spotlight?.media), soon: clean(data.soon?.media) }
}

// ── Info page: episodes, community recommendations, voice actor ids ────────
export async function fetchInfoExtras(id) {
  const data = await run(`
    query ($id: Int) {
      Media(id: $id, type: ANIME) {
        id
        schedule: airingSchedule(page: 1, perPage: 50) { pageInfo { hasNextPage } nodes { episode airingAt } }
        upcoming: airingSchedule(notYetAired: true, page: 1, perPage: 25) { nodes { episode airingAt } }
        streamingEpisodes { title thumbnail url site }
        recommendations(sort: [RATING_DESC, ID], page: 1, perPage: 20) {
          nodes { rating mediaRecommendation { ${CARD} } }
        }
        characters(sort: [ROLE, RELEVANCE, ID], perPage: 24) {
          edges { node { id } voiceActors(language: JAPANESE, sort: [RELEVANCE, ID]) { id } }
        }
      }
    }`, { id: Number(id) }, { ttl: HOUR })
  const m = data.Media
  if (!m) return { schedule: [], scheduleCut: false, streaming: [], recommendations: [], vaByChar: {} }
  const seen = new Set()
  const schedule = [...(m.schedule?.nodes || []), ...(m.upcoming?.nodes || [])]
    .filter(n => n?.episode > 0 && !seen.has(n.episode) && seen.add(n.episode))
  const vaByChar = {}
  for (const e of m.characters?.edges || []) {
    const va = e?.voiceActors?.[0]
    if (e?.node?.id && va?.id) vaByChar[e.node.id] = va.id
  }
  return {
    schedule,
    scheduleCut: !!m.schedule?.pageInfo?.hasNextPage,
    streaming: m.streamingEpisodes || [],
    recommendations: (m.recommendations?.nodes || [])
      .filter(n => n?.mediaRecommendation && !n.mediaRecommendation.isAdult)
      .map(n => ({ rating: n.rating || 0, media: n.mediaRecommendation })),
    vaByChar,
  }
}

// ── Browse: ready-made shelves (one request) ───────────────────────────────
export async function fetchShelves() {
  const { season, year } = currentSeason()
  const data = await run(`
    query ($season: MediaSeason, $year: Int) {
      season: Page(page: 1, perPage: 20) {
        media(type: ANIME, season: $season, seasonYear: $year, sort: [SCORE_DESC, POPULARITY_DESC], isAdult: false, format_not_in: [MUSIC], status_not: NOT_YET_RELEASED) { ${CARD} }
      }
      short: Page(page: 1, perPage: 20) {
        media(type: ANIME, episodes_lesser: 14, format_in: [TV, ONA], status: FINISHED, sort: [SCORE_DESC, ID], isAdult: false, popularity_greater: 20000) { ${CARD} }
      }
      completed: Page(page: 1, perPage: 20) {
        media(type: ANIME, format_in: [TV], status: FINISHED, sort: [SCORE_DESC, ID], isAdult: false) { ${CARD} }
      }
      popular: Page(page: 1, perPage: 20) {
        media(type: ANIME, sort: [POPULARITY_DESC, ID], isAdult: false, format_not_in: [MUSIC]) { ${CARD} }
      }
    }`, { season, year }, { ttl: 6 * HOUR, persist: true })
  return {
    season: clean(data.season?.media),
    short: clean(data.short?.media),
    completed: clean(data.completed?.media),
    popular: clean(data.popular?.media),
  }
}

// ── Search: characters and people (one request) ────────────────────────────
export async function searchPeople(query) {
  const q = String(query || '').trim().replace(/\s+/g, ' ').toLowerCase()
  if (!q) return { characters: [], staff: [] }
  const data = await run(`
    query ($q: String) {
      characters: Page(page: 1, perPage: 12) {
        characters(search: $q, sort: [SEARCH_MATCH, FAVOURITES_DESC]) {
          id
          name { full native }
          image { medium large }
          media(type: ANIME, sort: [POPULARITY_DESC], perPage: 1) { nodes { id title { english romaji } isAdult } }
        }
      }
      staff: Page(page: 1, perPage: 12) {
        staff(search: $q, sort: [SEARCH_MATCH, FAVOURITES_DESC]) {
          id
          name { full native }
          image { medium large }
          primaryOccupations
        }
      }
    }`, { q }, { ttl: DAY / 4 })
  return {
    // A character known only from adult titles is left out
    characters: (data.characters?.characters || []).filter(c => c && !c.media?.nodes?.[0]?.isAdult),
    staff: (data.staff?.staff || []).filter(Boolean),
  }
}
