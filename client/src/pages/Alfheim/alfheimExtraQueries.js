// AniList lookups for Alfheim's newer pages. Every call is ONE request
// through the shared, rate-limited client (several blocks under aliases
// where a page needs more than one list), cached in memory, and public lists
// (the Dashboard spotlight) are also kept on the device
// so they show again after a reload. Per-title / per-person lookups stay in
// memory only, so no browsing history is left behind.
// Adult titles are always left out.
import { anilistFetchCached } from '../../utils/anilistClient'
import { rankResults, cleanSearchTerm, PERSON_RANK } from '../../utils/searchRank'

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

// ── Search: characters and people (one request) ────────────────────────────
// Best name match first (full, native and alternative names), then the most
// favourited. Rejects when AniList couldn't be reached.
export async function searchPeople(query) {
  const q = cleanSearchTerm(query)
  if (!q) return { characters: [], staff: [] }
  const data = await run(`
    query ($q: String) {
      characters: Page(page: 1, perPage: 12) {
        characters(search: $q, sort: [SEARCH_MATCH, FAVOURITES_DESC]) {
          id
          name { full native alternative }
          image { medium large }
          favourites
          media(type: ANIME, sort: [POPULARITY_DESC], perPage: 1) { nodes { id title { english romaji } isAdult } }
        }
      }
      staff: Page(page: 1, perPage: 12) {
        staff(search: $q, sort: [SEARCH_MATCH, FAVOURITES_DESC]) {
          id
          name { full native alternative }
          image { medium large }
          primaryOccupations
          favourites
        }
      }
    }`, { q }, { ttl: DAY / 4 })
  return {
    // A character known only from adult titles is left out
    characters: rankResults(q, (data.characters?.characters || []).filter(c => c && !c.media?.nodes?.[0]?.isAdult), PERSON_RANK),
    staff: rankResults(q, (data.staff?.staff || []).filter(Boolean), PERSON_RANK),
  }
}
