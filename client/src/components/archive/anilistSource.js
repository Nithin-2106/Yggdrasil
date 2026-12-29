// The Archive's titles from AniList, for Alfheim (anime) and Valhalla
// (manga). Both ask the same query the same way; only the media type and
// what "Type" means (format or country) differ.
import { anilistFetchCached, EROTIC_GENRES } from '../../utils/anilistClient'
import { isoDay } from '../../utils/releaseDates'
import { ANILIST_GENRES, yearRange } from './archiveModel'

const PER_PAGE = 30
// Kept in memory for 15 minutes (page 1 also on the device, so the Archive
// still opens offline), so flipping between tabs doesn't spend AniList's
// ~30-requests-a-minute budget again
const TTL = 15 * 60 * 1000

const GENRE_OPTIONS = ANILIST_GENRES.map(g => ({ value: g, label: g }))

const OUT = { statusNot: 'NOT_YET_RELEASED' }
const TAB_VARS = {
  airing:   { sort: 'POPULARITY_DESC', status: 'RELEASING' },
  trending: { sort: 'TRENDING_DESC', ...OUT },
  popular:  { sort: 'POPULARITY_DESC', ...OUT },
  toprated: { sort: 'SCORE_DESC', ...OUT },
  recent:   { sort: 'START_DATE_DESC', ...OUT },
  upcoming: { sort: 'POPULARITY_DESC', status: 'NOT_YET_RELEASED' },
}

// One query for every view: variables that aren't set are left out, and
// AniList then doesn't apply them
const QUERY = `
  query ($type: MediaType, $page: Int, $sort: [MediaSort], $status: MediaStatus, $statusNot: MediaStatus, $formats: [MediaFormat], $formatsNot: [MediaFormat], $country: CountryCode, $genre: String, $genresNot: [String], $after: FuzzyDateInt, $before: FuzzyDateInt) {
    Page(page: $page, perPage: ${PER_PAGE}) {
      pageInfo { hasNextPage }
      media(
        type: $type
        isAdult: false
        sort: $sort
        status: $status
        status_not: $statusNot
        format_in: $formats
        format_not_in: $formatsNot
        countryOfOrigin: $country
        genre: $genre
        genre_not_in: $genresNot
        startDate_greater: $after
        startDate_lesser: $before
      ) {
        id
        title { english romaji native }
        coverImage { medium large extraLarge }
        format
        countryOfOrigin
        averageScore
        popularity
        episodes
        chapters
        genres
        startDate { year }
      }
    }
  }
`

/** AniList's variables for a page of a view. `filter` is the Type choice's. */
export function anilistVariables(mediaType, view, filter, page) {
  const { sort, ...status } = TAB_VARS[view.tab]
  // ID breaks ties, so a title can't slip between pages or show on two
  const vars = { type: mediaType, page, sort: [sort, 'ID_DESC'], ...status, formatsNot: [mediaType === 'ANIME' ? 'MUSIC' : 'NOVEL'], ...filter }
  if (view.genre) vars.genre = view.genre
  // Erotic titles only when they are asked for by name
  if (!EROTIC_GENRES.includes(view.genre)) vars.genresNot = EROTIC_GENRES
  // Dates are YYYYMMDD, and YYYY0000 when only the year is known
  const range = yearRange(view.year)
  if (range) {
    vars.after = (range[0] - 1) * 10000 + 1231
    vars.before = (range[1] + 1) * 10000
  } else if (view.since) {
    vars.after = Number(isoDay(-view.since).replaceAll('-', ''))
  } else if (view.tab === 'recent') {
    // Titles with no start date would otherwise come first
    vars.after = 10000101
  }
  return vars
}

/**
 * types: [{ value, label, filter? }], the Type filter
 * typeOf(media): the realm's name for its type ("Series", "Manhwa")
 * hrefOf(id): its Info page
 */
export function createAnilistSource({ mediaType, types, typeOf, hrefOf }) {
  const filters = new Map(types.map(t => [t.value, t.filter]))
  const count = m => (mediaType === 'ANIME'
    ? (m.episodes > 0 ? `${m.episodes} ep${m.episodes === 1 ? '' : 's'}` : null)
    : (m.chapters > 0 ? `${m.chapters} ch` : null))
  const realm = mediaType === 'ANIME' ? 'anime' : 'manga'
  const toItem = m => {
    const title = m.title?.english || m.title?.romaji || m.title?.native || '', year = m.startDate?.year || null
    return {
      key: String(m.id),
      id: m.id,
      title,
      cover: m.coverImage,
      type: typeOf(m),
      year,
      score: m.averageScore ? (m.averageScore / 10).toFixed(1) : null,
      detail: count(m),
      to: hrefOf(m.id),
      following: m.popularity || 0,
      // How your list finds it, and what adds it
      part: { realm, id: m.id, item: { id: m.id, title, cover: m.coverImage?.extraLarge || m.coverImage?.large || '', format: m.format, episodes: m.episodes, chapters: m.chapters, year, genres: m.genres || [], countryOfOrigin: m.countryOfOrigin } },
    }
  }
  return {
    site: 'AniList',
    toItem,
    typeGroups: [{ id: 'type', options: types.map(({ value, label }) => ({ value, label })) }],
    genresFor: () => GENRE_OPTIONS,
    async loadPage(view, cursor) {
      const page = cursor || 1
      const data = await anilistFetchCached(QUERY, anilistVariables(mediaType, view, filters.get(view.type), page), { ttl: TTL, persist: page === 1 })
      if (!data?.Page) throw new Error('AniList could not be reached')
      const media = data.Page.media || []
      return {
        cursor: page + 1,
        // AniList can promise a next page and then send an empty one
        done: !media.length || !data.Page.pageInfo?.hasNextPage,
        items: media.filter(m => m?.id && (m.coverImage?.large || m.coverImage?.extraLarge)).map(toItem),
      }
    },
  }
}
