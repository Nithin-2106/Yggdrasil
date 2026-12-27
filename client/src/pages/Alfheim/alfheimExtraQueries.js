// AniList lookups for Alfheim's newer pages. Every call is ONE request
// through the shared, rate-limited client (several blocks under aliases
// where a page needs more than one list), cached in memory, and public lists
// (the Dashboard spotlight) are also kept on the device
// so they show again after a reload. Per-title / per-person lookups stay in
// memory only, so no browsing history is left behind.
// Adult titles are always left out.
import { anilistFetchCached } from '../../utils/anilistClient'
import { firstPage, morePages, readPages } from '../../components/profile/anilistPages'

const HOUR = 60 * 60 * 1000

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
const charMedia = page => `media(type: ANIME, sort: [POPULARITY_DESC, ID], page: ${page}, perPage: 25) {
    pageInfo { hasNextPage }
    edges {
      characterRole
      node { ${CARD} }
      jp: voiceActors(language: JAPANESE, sort: [RELEVANCE, ID]) { id name { full native } image { medium large } }
      en: voiceActors(language: ENGLISH, sort: [RELEVANCE, ID]) { id name { full native } image { medium large } }
    }
  }
`

const appearances = edges => edges
  .filter(e => e?.node && !e.node.isAdult)
  .map(e => ({ role: e.characterRole, media: e.node, jp: e.jp || [], en: e.en || [] }))

/** Resolves { character, appearances: { items, next } }, or null when AniList has no such id. */
export async function fetchCharacter(id) {
  const data = await run(`
    query ($id: Int) {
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
        ${charMedia(1)}
      }
    }`, { id: Number(id) }, { ttl: 6 * HOUR })
  const c = data.Character
  if (!c) return null
  const { media, ...character } = c
  return { character, appearances: firstPage(media, appearances) }
}

/** More of a character's anime, from a page on. */
export async function fetchCharacterMedia(id, from) {
  const data = await run(`query ($id: Int) { Character(id: $id) { id ${morePages(charMedia, from)} } }`, { id: Number(id) }, { ttl: 6 * HOUR })
  return readPages(data.Character, appearances, from)
}

// ── Person (staff) page ────────────────────────────────────────────────────
// Best known first, so what they are known for is there from the start; the
// page itself puts the newest on top
const staffRoles = page => `staffMedia(type: ANIME, sort: [POPULARITY_DESC, ID], page: ${page}, perPage: 25) {
    pageInfo { hasNextPage }
    edges { staffRole node { ${CARD} } }
  }
`
const staffVoiced = page => `characterMedia(sort: [POPULARITY_DESC, ID], page: ${page}, perPage: 25) {
    pageInfo { hasNextPage }
    edges {
      characterRole
      node { ${CARD} type }
      characters { id name { full } image { medium large } }
    }
  }
`

// The same title can appear several times (one row per role): one item each
function creditsIn(edges) {
  const out = []
  const byId = new Map()
  for (const e of edges) {
    if (!e?.node || e.node.isAdult) continue
    const had = byId.get(e.node.id)
    if (had) { if (e.staffRole && !had.roles.includes(e.staffRole)) had.roles.push(e.staffRole); continue }
    const item = { media: e.node, roles: e.staffRole ? [e.staffRole] : [] }
    byId.set(e.node.id, item)
    out.push(item)
  }
  return out
}

function voicedIn(edges) {
  const items = []
  for (const e of edges) {
    if (!e?.node || e.node.isAdult || (e.node.type && e.node.type !== 'ANIME')) continue
    for (const ch of e.characters || []) {
      if (ch?.id) items.push({ character: ch, role: e.characterRole, media: e.node })
    }
  }
  return items
}

/** Resolves { person, roles: { items, next }, voiced: { items, next } }, or null when unknown. */
export async function fetchPerson(id) {
  const data = await run(`
    query ($id: Int) {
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
        ${staffRoles(1)}
        ${staffVoiced(1)}
      }
    }`, { id: Number(id) }, { ttl: 6 * HOUR })
  const s = data.Staff
  if (!s) return null
  const { staffMedia, characterMedia: cm, ...person } = s
  return { person, roles: firstPage(staffMedia, creditsIn), voiced: firstPage(cm, voicedIn) }
}

export async function fetchPersonRoles(id, from) {
  const data = await run(`query ($id: Int) { Staff(id: $id) { id ${morePages(staffRoles, from)} } }`, { id: Number(id) }, { ttl: 6 * HOUR })
  return readPages(data.Staff, creditsIn, from)
}

export async function fetchPersonVoiced(id, from) {
  const data = await run(`query ($id: Int) { Staff(id: $id) { id ${morePages(staffVoiced, from)} } }`, { id: Number(id) }, { ttl: 6 * HOUR })
  return readPages(data.Staff, voicedIn, from)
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
      .filter(n => n?.rating > 0 && n.mediaRecommendation && !n.mediaRecommendation.isAdult)
      .map(n => ({ rating: n.rating, media: n.mediaRecommendation })),
    vaByChar,
  }
}
