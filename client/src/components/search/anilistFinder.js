// What the Search page asks of AniList, for Alfheim (anime) and Valhalla
// (manga). A finder is the Archive's source plus:
//   find(q, { adult, quick })        every match, with characters and people;
//                                    quick: the first titles only, for pickers
//   discover(view, cursor, { adult }) titles by the advanced choices alone
//   isType / isFame                  the advanced choices a title answers to
// AniList allows about 30 `Page` blocks a minute, so each search asks for as
// few as it can.
import { anilistFetchCached } from '../../utils/anilistClient'
import { cleanSearchTerm, fallbackTerms, matchScore, MATCH_MIN } from '../../utils/searchRank'
import { hasPortrait, splitYear, yearSpan } from './searchModel'

const TTL = 10 * 60 * 1000
const PER = 50
const MAX_FIND_PAGES = 6
const DISCOVER_PAGES = [0, 1]

const FIELDS = `
  id isAdult
  title { english romaji native }
  synonyms
  coverImage { medium large extraLarge }
  format status countryOfOrigin averageScore popularity episodes chapters genres
  startDate { year month day }
`
const RUN = { RELEASING: 'running', HIATUS: 'running', FINISHED: 'finished', CANCELLED: 'finished', NOT_YET_RELEASED: 'upcoming' }

const FIND = `
  query ($type: MediaType, $q: String, $page: Int, $not: [MediaFormat], $adult: Boolean, $people: Boolean!) {
    m: Page(page: $page, perPage: ${PER}) {
      pageInfo { hasNextPage }
      media(search: $q, type: $type, format_not_in: $not, isAdult: $adult, sort: [SEARCH_MATCH, POPULARITY_DESC]) { ${FIELDS} }
    }
    c: Page(perPage: 25) @include(if: $people) { characters(search: $q, sort: [SEARCH_MATCH, FAVOURITES_DESC]) {
      id name { full native alternative } image { large } favourites
      media(type: $type, sort: [POPULARITY_DESC], perPage: 1) { nodes { title { english romaji } isAdult } }
    } }
    s: Page(perPage: 25) @include(if: $people) { staff(search: $q, sort: [SEARCH_MATCH, FAVOURITES_DESC]) {
      id name { full native alternative } image { large } favourites primaryOccupations
      staffMedia(type: $type, sort: [POPULARITY_DESC], perPage: 1) { nodes { title { english romaji } isAdult } }
    } }
  }
`

const DISCOVER = `
  query ($type: MediaType, $not: [MediaFormat], $adult: Boolean, $sort: [MediaSort], $formats: [MediaFormat], $country: CountryCode, $genres: [String], $status: [MediaStatus], $after: FuzzyDateInt, $before: FuzzyDateInt, $score: Int, $popOver: Int, $popUnder: Int, ${DISCOVER_PAGES.map(n => `$p${n}: Int`).join(', ')}) {
    ${DISCOVER_PAGES.map(n => `p${n}: Page(page: $p${n}, perPage: ${PER}) {
      pageInfo { hasNextPage }
      media(type: $type, format_not_in: $not, isAdult: $adult, sort: $sort, format_in: $formats, countryOfOrigin: $country, genre_in: $genres, status_in: $status, startDate_greater: $after, startDate_lesser: $before, averageScore_greater: $score, popularity_greater: $popOver, popularity_lesser: $popUnder) { ${FIELDS} }
    }`).join('\n')}
  }
`
const SORT = { '': 'POPULARITY_DESC', popular: 'POPULARITY_DESC', rated: 'SCORE_DESC', newest: 'START_DATE_DESC', az: 'POPULARITY_DESC' }
const STATUSES = { running: ['RELEASING', 'HIATUS'], finished: ['FINISHED', 'CANCELLED'], upcoming: ['NOT_YET_RELEASED'] }
const RATED_BY = 500 // followers a title needs before its score says much
const GEM_SCORE = 7.5

const mediaTitle = m => m?.title?.english || m?.title?.romaji || ''

/** AniList's variables for one batch of a search by choices alone. */
export function discoverVariables({ mediaType, filter, fame }, v, cursor, adult) {
  const vars = {
    type: mediaType, not: [mediaType === 'ANIME' ? 'MUSIC' : 'NOVEL'], sort: [SORT[v.sort], 'ID_DESC'], ...filter,
    ...Object.fromEntries(DISCOVER_PAGES.map(n => [`p${n}`, cursor + n])),
  }
  if (!adult) vars.adult = false
  if (v.genres.length) vars.genres = v.genres
  if (v.status) vars.status = STATUSES[v.status]
  // Dates are YYYYMMDD, and YYYY0000 when only the year is known
  const [from, to] = yearSpan(v)
  if (from) vars.after = (from - 1) * 10000 + 1231
  else if (v.sort === 'newest') vars.after = 10000101 // undated titles would come first
  if (to) vars.before = (to + 1) * 10000
  if (v.score) vars.score = Number(v.score) * 10 - 1
  if (v.sort === 'rated') vars.popOver = RATED_BY
  if (v.fame === 'known') vars.popOver = fame.known
  if (v.fame === 'gem') { vars.popUnder = fame.gem; vars.popOver = RATED_BY; vars.score = Math.max(vars.score || 0, GEM_SCORE * 10 - 1) }
  return vars
}

/**
 * source: createAnilistSource's; mediaType, types: as given to it
 * fame: { known, gem }  followers a well-known title has, and a hidden gem hasn't
 * characterTo, personTo (id → path)
 */
export function createAnilistFinder({ source, mediaType, types, fame, characterTo, personTo }) {
  const byValue = new Map(types.map(t => [t.value, t]))
  const toItem = (m, place) => ({
    ...source.toItem(m),
    names: [m.title?.english, m.title?.romaji, m.title?.native].filter(Boolean),
    altNames: m.synonyms || [],
    genres: m.genres || [],
    rating: m.averageScore ? m.averageScore / 10 : null,
    fame: m.popularity || 0,
    trusted: (m.popularity || 0) >= RATED_BY,
    date: m.startDate?.year ? [m.startDate.year, m.startDate.month || 1, m.startDate.day || 1].map(n => String(n).padStart(2, '0')).join('-') : '',
    run: RUN[m.status] || '',
    place,
    raw: m,
  })
  const collect = (pages, adult) => {
    const seen = new Set(), out = []
    pages.flatMap(p => p?.media || []).forEach(m => { if (m?.id && (adult || !m.isAdult) && !seen.has(m.id) && seen.add(m.id)) out.push(m) })
    return out
  }
  // Only people with a title in this realm (voice actors have no list to ask);
  // someone known only for adult titles stays out, like those titles do
  const worksOf = p => (p.media || p.staffMedia)?.nodes || []
  const known = (adult, needsWork) => p => hasPortrait(p?.image?.large) && (worksOf(p).length || !needsWork) && (adult || !worksOf(p)[0]?.isAdult)
  const person = (p, to, sub) => ({
    id: p.id, name: p.name?.full || p.name?.native || '', image: p.image.large, sub, to: to(p.id), fame: p.favourites || 0,
    names: [p.name?.full, p.name?.native].filter(Boolean), altNames: (p.name?.alternative || []).filter(Boolean),
  })

  return {
    ...source,
    isType: (item, value) => value === 'all' || item.type === byValue.get(value)?.label,
    isFame: (item, value) => (value === 'known' ? item.fame > fame.known : item.fame < fame.gem && item.rating >= GEM_SCORE && item.trusted),

    async find(q, { adult = false, quick = false } = {}) {
      const { text, year } = splitYear(q)
      const term = cleanSearchTerm(q)
      const ask = async (words, page, people) => {
        const data = await anilistFetchCached(FIND, { type: mediaType, q: words, page, people, not: [mediaType === 'ANIME' ? 'MUSIC' : 'NOVEL'], ...(adult ? {} : { adult: false }) }, { ttl: TTL })
        if (!data) throw new Error('AniList could not be reached')
        return data
      }
      const first = await ask(term, 1, !quick)
      const pages = [first.m]
      // Page 2 on rarely exists: AniList itself matches only so many
      while (!quick && pages.at(-1)?.pageInfo?.hasNextPage && pages.length < MAX_FIND_PAGES) {
        const more = await ask(term, pages.length + 1, false).catch(() => null)
        if (!more) break
        pages.push(more.m)
      }
      const found = collect(pages, adult)
      let items = found.map((m, i) => toItem(m, i / found.length))
      // Little or nothing: the same words more loosely, and without the year.
      // Of that wider net only what fits what was typed stays.
      const loose = [...new Set([...(year ? [cleanSearchTerm(text)] : []), ...(items.length < 4 ? fallbackTerms(text) : [])])].filter(t => t !== term).slice(0, quick ? 1 : 2)
      for (const words of loose) {
        const more = await ask(words, 1, false).catch(() => null)
        const have = new Set(items.map(i => i.key))
        const wider = collect([more?.m], adult).map(m => toItem(m, 1)).filter(i => !have.has(i.key))
        const near = wider.filter(i => matchScore(text, [...i.names, ...i.altNames]) >= MATCH_MIN)
        items = [...items, ...(near.length || items.length ? near : wider)]
        if (near.length) break
      }
      return {
        items, next: null,
        characters: (first.c?.characters || []).filter(known(adult, true)).map(c => person(c, characterTo, mediaTitle(c.media?.nodes?.[0]) || c.name?.native)),
        people: (first.s?.staff || []).filter(known(adult, mediaType === 'MANGA')).map(p => person(p, personTo, (p.primaryOccupations || []).slice(0, 2).join(', ') || mediaTitle(p.staffMedia?.nodes?.[0]))),
      }
    },

    async discover(v, cursor, { adult = false } = {}) {
      const at = cursor || 1
      const data = await anilistFetchCached(DISCOVER, discoverVariables({ mediaType, filter: byValue.get(v.type)?.filter, fame }, v, at, adult), { ttl: TTL })
      if (!data) throw new Error('AniList could not be reached')
      const pages = DISCOVER_PAGES.map(n => data[`p${n}`])
      const last = pages.at(-1)
      return { items: collect(pages, adult).map(m => toItem(m, 0)), next: last?.pageInfo?.hasNextPage && last.media?.length ? at + DISCOVER_PAGES.length : null }
    },
  }
}
