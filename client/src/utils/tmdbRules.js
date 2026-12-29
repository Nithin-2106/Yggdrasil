// What belongs in each realm TMDB fills: Midgard (Korean, Chinese and
// Japanese dramas and films) and Jotunheim (English series and movies).
// Search, the rails, the Archive, quick add and Oracle all ask these rules,
// so a title is in a realm everywhere or nowhere. Plain data and functions.

// 16 = Animation, 10764 = Reality, 10767 = Talk Show, 10763 = News.
// 10766 (Soap) is NOT blocked: TMDB tags many long-running dramas with it.
export const BLOCKED_GENRES = new Set([16, 10764, 10767, 10763])
const TV_MOVIE = 10770
const ANIMATION = 16

const genreIds = item => item?.genre_ids || (item?.genres || []).map(g => g?.id)
const languageOf = item => (item?.original_language || '').toLowerCase()
const countriesOf = item => (item?.origin_country || []).map(c => String(c).toUpperCase())

// A TMDB list item's kind: only films have a `title`
export const itemKind = item => (item?.media_type === 'movie' || item?.tmdbKind === 'movie' || item?.title != null ? 'movie' : 'tv')

// TMDB numbers films and series separately, so an id alone isn't one title
export const itemKey = item => `${itemKind(item)}:${item.id}`

// The original language wins (a Korean-language co-production with a Chinese
// studio is a Kdrama); origin country is only the fallback.
export function detectDramaType(item) {
  const countries = countriesOf(item)
  const lang = languageOf(item)
  if (lang === 'ko') return 'Kdrama'
  if (lang === 'zh' || lang === 'cn') return 'Cdrama'
  if (lang === 'ja') return 'Jdrama'
  if (countries.includes('KR')) return 'Kdrama'
  if (['CN', 'TW', 'HK'].some(c => countries.includes(c))) return 'Cdrama'
  if (countries.includes('JP')) return 'Jdrama'
  return 'Drama'
}

// Quick add stores the origin country's type first, then the language's
function originType(item) {
  const countries = countriesOf(item)
  if (countries.includes('KR')) return 'Kdrama'
  if (['CN', 'TW', 'HK'].some(c => countries.includes(c))) return 'Cdrama'
  if (countries.includes('JP')) return 'Jdrama'
  const type = detectDramaType(item)
  return type === 'Drama' ? 'Kdrama' : type
}

export const ASIAN = {
  key: 'drama',
  // Goes into cache keys, so the realms never read each other's lists
  cachePart: '',
  languages: ['ko', 'zh', 'ja'],
  blocked: BLOCKED_GENRES,
  isOrigin: item => detectDramaType(item) !== 'Drama',
  isOther: () => false,
  /** The realm's type of a TMDB title, or null when it isn't one of its. */
  typeOf: item => { const t = detectDramaType(item); return t === 'Drama' ? null : t },
  fallbackType: () => 'Kdrama',
  // What an entry is made of: its origin, and series or film
  entryFields: (item, kind) => ({ type: originType(item), format: kind === 'movie' ? 'Movie' : 'Series' }),
}

// TMDB lists wrestling as scripted, and list items carry no keywords
const WRESTLING_TITLE = /^(WWE|WWF|WCW|ECW|AEW|TNA|ROH|NXT)\b/

const screenFormat = (item, kind = itemKind(item)) =>
  (kind !== 'movie' ? 'Series' : genreIds(item).includes(TV_MOVIE) ? 'Special' : 'Movie')

export const ENGLISH = {
  key: 'screen',
  cachePart: 'en:',
  languages: ['en'],
  // Animation stays in: Arcane and Pixar's films have no other realm
  blocked: new Set([...BLOCKED_GENRES].filter(g => g !== ANIMATION)),
  isOrigin: item => languageOf(item) === 'en',
  isOther: item => WRESTLING_TITLE.test(item?.name || item?.title || ''),
  // Its types are formats: made-for-TV films are the specials
  typeOf: item => (languageOf(item) === 'en' ? screenFormat(item) : null),
  fallbackType: item => screenFormat(item),
  entryFields: (item, kind) => ({ format: screenFormat(item, kind) }),
}

/** Is this TMDB list item one of the realm's (poster or not)? */
export function inRealm(rules, item) {
  if (!item || item.id == null || item.adult) return false
  if (genreIds(item).some(g => rules.blocked.has(g))) return false
  return rules.isOrigin(item) && !rules.isOther(item)
}

/** Can it show on a card, too? Those need a poster. */
export const isRealmItem = (rules, item) => inRealm(rules, item) && !!item.poster_path

export const withoutBlocked = rules => [...rules.blocked].join(',')

// TMDB's keywords for erotic films and series (softcore, erotic movie,
// eroticism, pink film, erotic drama, sexploitation and their like). What the
// Dashboard and the Archive offer leaves them out; Search still finds them.
export const EROTIC = [155477, 190370, 1664, 159551, 364719, 343572, 10053, 256466, 207807, 238059, 301766, 155139]

/** The rules of a realm that TMDB fills, by its key. */
export const TMDB_RULES = { drama: ASIAN, screen: ENGLISH }
export const TMDB_REALMS = Object.keys(TMDB_RULES)
export const isTmdbRealm = realm => TMDB_REALMS.includes(realm)
