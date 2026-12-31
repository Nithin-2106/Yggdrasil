// Deterministic fake TMDB, answered for /api/tmdb?path=... (the app's proxy).
// Shapes follow TMDB's v3 API for the paths the proxy allows.

import { HIDDEN, hiddenItem, hiddenKeywords, hiddenList } from './hidden.js'

const TV = [
  ['Crash Landing on You', '사랑의 불시착', 'ko', 'KR'],
  ['Guardian: The Lonely and Great God', '쓸쓸하고 찬란하神-도깨비', 'ko', 'KR'],
  ['Reply 1988', '응답하라 1988', 'ko', 'KR'],
  ['My Mister', '나의 아저씨', 'ko', 'KR'],
  ['Signal', '시그널', 'ko', 'KR'],
  ['Mr. Sunshine', '미스터 션샤인', 'ko', 'KR'],
  ['Hospital Playlist', '슬기로운 의사생활', 'ko', 'KR'],
  ['Extraordinary Attorney Woo', '이상한 변호사 우영우', 'ko', 'KR'],
  ['Move to Heaven', '무브 투 헤븐: 나는 유품정리사입니다', 'ko', 'KR'],
  ['Moving', '무빙', 'ko', 'KR'],
  ['Twenty-Five Twenty-One', '스물다섯 스물하나', 'ko', 'KR'],
  ['When Life Gives You Tangerines', '폭싹 속았수다', 'ko', 'KR'],
  ['Weak Hero Class 1', '약한영웅 Class 1', 'ko', 'KR'],
  ['Prison Playbook', '슬기로운 감빵생활', 'ko', 'KR'],
  ['Nirvana in Fire', '琅琊榜', 'zh', 'CN'],
  ['The Untamed', '陈情令', 'zh', 'CN'],
  ['Love Like the Galaxy', '星汉灿烂', 'zh', 'CN'],
  ['Story of Yanxi Palace', '延禧攻略', 'zh', 'CN'],
  ['Joy of Life', '庆余年', 'zh', 'CN'],
  ['Hidden Love', '偷偷藏不住', 'zh', 'CN'],
  ['The Long Season', '漫长的季节', 'zh', 'CN'],
  ['Someday or One Day', '想見你', 'zh', 'TW'],
  ['Midnight Diner', '深夜食堂', 'ja', 'JP'],
  ['Unnatural', 'アンナチュラル', 'ja', 'JP'],
  ['MIU404', 'MIU404', 'ja', 'JP'],
  ['Hanzawa Naoki', '半沢直樹', 'ja', 'JP'],
  ['Silent', 'silent', 'ja', 'JP'],
  ['First Love', 'First Love 初恋', 'ja', 'JP'],
  ['Quartet', 'カルテット', 'ja', 'JP'],
  ["Ossan's Love", 'おっさんずラブ', 'ja', 'JP'],
  ['Mother', 'Mother', 'ja', 'JP'],
  ['Kingdom', '킹덤', 'ko', 'KR'],
]

// A second run of each series, so every origin has more than one page.
TV.push(...TV.map(([n, o, l, c]) => [`${n} 2`, `${o} 2`, l, c]))

// Jotunheim's, after the rest so no other id moves
const ENGLISH_TV = ['Breaking Bad', 'The Wire', 'Chernobyl', 'Succession', 'Severance', 'The Crown', 'Dark Matter', 'Slow Horses',
  'Fleabag', 'The Expanse', 'Better Call Saul', 'Black Sails', 'Mindhunter', 'The Bear', 'Andor', 'Arcane',
  'Broadchurch', 'Deadwood', 'Fargo', 'Halt and Catch Fire', 'Justified', 'Peaky Blinders', 'Sherlock', 'Station Eleven']
TV.push(...ENGLISH_TV.map((n, i) => [n, n, 'en', i % 3 ? 'US' : 'GB']))

const MOVIES = [
  ['Parasite', '기생충', 'ko'],
  ['Decision to Leave', '헤어질 결심', 'ko'],
  ['Burning', '버닝', 'ko'],
  ['Oldboy', '올드보이', 'ko'],
  ['In the Mood for Love', '花樣年華', 'cn'],
  ['Shoplifters', '万引き家族', 'ja'],
  ['Drive My Car', 'ドライブ・マイ・カー', 'ja'],
  ['Perfect Days', 'PERFECT DAYS', 'ja'],
  ['Train to Busan', '부산행', 'ko'],
  ['Train to Busan 2: Peninsula', '반도', 'ko'],
  ...['Interstellar', 'Arrival', 'The Matrix', 'Inception', 'Whiplash', 'Knives Out', 'Dune', 'Heat',
    'Coco', 'Gladiator', 'Paddington 2', 'Ex Machina'].map(t => [t, t, 'en']),
]

const PEOPLE = ['Son Ye-jin', 'Hyun Bin', 'Lee Ji-eun', 'Hu Ge', 'Xiao Zhan', 'Arata Iura', 'Masami Nagasawa', 'Park Chan-wook', 'Bong Joon-ho', 'Kim Tae-ri']

export const TV_BASE = 70000
export const MOVIE_BASE = 60000
export const PERSON_BASE = 40000
const COLLECTION_ID = 99001

const h = (n, salt = 0) => {
  let x = (n * 2654435761 + salt * 40503) >>> 0
  x = (x ^ (x >>> 15)) >>> 0; x = Math.imul(x, 2246822519) >>> 0
  return (x ^ (x >>> 13)) >>> 0
}
const GENRE_POOL = [18, 35, 80, 9648, 10759, 10765, 10751, 10768]
const MOVIE_GENRES = [18, 53, 80, 10749, 28, 9648]
const GENRE_NAMES = {
  10759: 'Action & Adventure', 35: 'Comedy', 80: 'Crime', 18: 'Drama', 10751: 'Family', 9648: 'Mystery',
  10765: 'Sci-Fi & Fantasy', 10766: 'Soap', 10768: 'War & Politics', 28: 'Action', 12: 'Adventure', 14: 'Fantasy',
  36: 'History', 27: 'Horror', 10402: 'Music', 10749: 'Romance', 878: 'Science Fiction', 53: 'Thriller', 10752: 'War',
}
const day = (y, m, d) => `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`
const isoIn = days => new Date(Date.now() + days * 86400000).toISOString().slice(0, 10)

function tvItem(id) {
  if (hiddenItem('tv', id)) return hiddenItem('tv', id)
  const i = id - TV_BASE - 1
  const row = TV[i]
  if (!row) return null
  const [name, original, lang, country] = row
  const year = 2024 - (h(id, 1) % 14)
  return {
    adult: false,
    id,
    name,
    original_name: original,
    original_language: lang,
    origin_country: [country],
    overview: `${name} is a fictional drama summary used by the end-to-end tests.`,
    poster_path: `/e2e-tv-${id}.jpg`,
    backdrop_path: `/e2e-tv-backdrop-${id}.jpg`,
    genre_ids: [GENRE_POOL[h(id, 2) % GENRE_POOL.length], 18].filter((g, k, a) => a.indexOf(g) === k),
    first_air_date: day(year, 1 + (h(id, 3) % 12), 1 + (h(id, 4) % 28)),
    vote_average: 7 + (h(id, 5) % 20) / 10,
    vote_count: Math.max(400, 3000 - i * 60),
    popularity: Math.max(20, 300 - i * 5),
    media_type: 'tv',
  }
}

function movieItem(id) {
  if (hiddenItem('movie', id)) return hiddenItem('movie', id)
  const i = id - MOVIE_BASE - 1
  const row = MOVIES[i]
  if (!row) return null
  const [title, original, lang] = row
  const year = 2023 - (h(id, 1) % 20)
  return {
    adult: false,
    id,
    title,
    original_title: original,
    original_language: lang,
    overview: `${title} is a fictional film summary used by the end-to-end tests.`,
    poster_path: `/e2e-movie-${id}.jpg`,
    backdrop_path: `/e2e-movie-backdrop-${id}.jpg`,
    genre_ids: [MOVIE_GENRES[h(id, 2) % MOVIE_GENRES.length], 18].filter((g, k, a) => a.indexOf(g) === k),
    release_date: day(year, 1 + (h(id, 3) % 12), 1 + (h(id, 4) % 28)),
    vote_average: 7 + (h(id, 5) % 20) / 10,
    vote_count: 9000 - i * 300,
    popularity: 200 - i * 6,
    video: false,
    media_type: 'movie',
  }
}

function personItem(id) {
  const i = id - PERSON_BASE - 1
  if (!PEOPLE[i]) return null
  return {
    adult: false, id, name: PEOPLE[i], original_name: PEOPLE[i], gender: i % 2 ? 2 : 1,
    known_for_department: i >= 7 && i <= 8 ? 'Directing' : 'Acting',
    profile_path: `/e2e-person-${id}.jpg`, popularity: 50 - i,
    known_for: [tvItem(TV_BASE + 1 + (i % TV.length))],
  }
}

const allTv = () => TV.map((_, i) => tvItem(TV_BASE + i + 1))
const allMovies = () => MOVIES.map((_, i) => movieItem(MOVIE_BASE + i + 1))
const LANG_OF = { ko: ['ko'], zh: ['zh', 'cn'], cn: ['zh', 'cn'], ja: ['ja'], en: ['en'] }

function listPage(items, params, perPage = 20) {
  const page = Math.max(1, Number(params.page) || 1)
  const totalPages = Math.max(1, Math.ceil(items.length / perPage))
  // Random pages past the end (the Explore pool reads some) wrap around.
  const start = (((page - 1) % totalPages)) * perPage
  return {
    page,
    results: items.slice(start, start + perPage),
    total_pages: totalPages,
    total_results: items.length,
  }
}

function rotate(items, key) {
  if (!items.length) return items
  const off = h(String(key).length, String(key).charCodeAt(0) || 0) % items.length
  return [...items.slice(off), ...items.slice(0, off)]
}

const norm = s => String(s || '').normalize('NFKD').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '')

function discover(kind, params) {
  let items = kind === 'movie' ? allMovies() : allTv()
  const langs = String(params.with_original_language || '').split('|').filter(Boolean).flatMap(l => LANG_OF[l] || [l])
  if (langs.length) items = items.filter(it => langs.includes(it.original_language))
  const countries = String(params.with_origin_country || '').split('|').filter(Boolean)
  if (countries.length && kind === 'tv') items = items.filter(it => it.origin_country.some(c => countries.includes(c)))
  return listPage(rotate(items, params.sort_by || ''), params)
}

const sameRealm = (a, b) => (a.original_language === 'en') === (b.original_language === 'en')

function credits(id, n = 6) {
  return {
    id,
    cast: Array.from({ length: n }, (_, k) => {
      const p = personItem(PERSON_BASE + 1 + (h(id, 10 + k) % 7))
      return { adult: false, id: p.id, name: p.name, original_name: p.name, character: `Role ${k + 1}`, profile_path: p.profile_path, order: k, known_for_department: 'Acting', credit_id: `c${id}${k}`, gender: p.gender, popularity: p.popularity }
    }).filter((c, k, a) => a.findIndex(x => x.id === c.id) === k),
    crew: [{ id: PERSON_BASE + 8, name: PEOPLE[7], job: 'Director', department: 'Directing', profile_path: `/e2e-person-${PERSON_BASE + 8}.jpg`, credit_id: `d${id}` }],
  }
}

const media = (prefix, id) => ({
  backdrops: [{ file_path: `/e2e-${prefix}-backdrop-${id}.jpg`, width: 1280, height: 720, aspect_ratio: 1.778, iso_639_1: null, vote_average: 5 }],
  posters: [{ file_path: `/e2e-${prefix}-${id}.jpg`, width: 500, height: 750, aspect_ratio: 0.667, iso_639_1: 'en', vote_average: 5 }],
  logos: [],
})

const providers = { results: {} }

function tvDetail(id, append = []) {
  const item = tvItem(id)
  if (!item) return null
  const seasons = 1 + (id % 2)
  const episodes = 12 + (h(id, 7) % 5)
  const ended = id % 3 !== 0
  const d = {
    ...item,
    genres: item.genre_ids.map(g => ({ id: g, name: GENRE_NAMES[g] || 'Drama' })),
    episode_run_time: [60],
    number_of_seasons: seasons,
    number_of_episodes: seasons * episodes,
    status: ended ? 'Ended' : 'Returning Series',
    in_production: !ended,
    type: 'Scripted',
    tagline: '',
    homepage: '',
    last_air_date: item.first_air_date,
    languages: [item.original_language],
    networks: [{ id: 300 + (id % 5), name: ['tvN', 'JTBC', 'Netflix', 'iQIYI', 'Fuji TV'][id % 5], logo_path: null, origin_country: item.origin_country[0] }],
    production_companies: [],
    production_countries: [{ iso_3166_1: item.origin_country[0], name: item.origin_country[0] }],
    spoken_languages: [{ iso_639_1: item.original_language, english_name: item.original_language, name: item.original_language }],
    created_by: [],
    seasons: Array.from({ length: seasons }, (_, k) => ({
      id: id * 10 + k + 1, season_number: k + 1, name: `Season ${k + 1}`, episode_count: episodes,
      air_date: item.first_air_date, poster_path: item.poster_path, overview: '', vote_average: 8,
    })),
    last_episode_to_air: { id: id * 1000, episode_number: episodes, season_number: seasons, name: `Episode ${episodes}`, air_date: item.first_air_date, runtime: 60, still_path: null, overview: '' },
    next_episode_to_air: ended ? null : { id: id * 1000 + 1, episode_number: 1, season_number: seasons + 1, name: 'Episode 1', air_date: isoIn(5), runtime: 60, still_path: null, overview: '' },
  }
  const extra = {
    credits: credits(id),
    aggregate_credits: credits(id),
    images: media('tv', id),
    videos: { results: [] },
    keywords: { results: hiddenKeywords(id) || [{ id: 1, name: 'friendship' }, { id: 2, name: 'workplace' }] },
    recommendations: listPage(hiddenKeywords(id) ? HIDDEN.filter(t => t.media_type === 'tv' && t.id !== id) : allTv().filter(t => t.id !== id && sameRealm(t, item)).slice(id % 6, (id % 6) + 8), {}),
    'watch/providers': providers,
    content_ratings: { results: [{ iso_3166_1: 'KR', rating: '15' }] },
  }
  for (const a of append) if (extra[a]) d[a] = extra[a]
  return { d, extra }
}

function movieDetail(id, append = []) {
  const item = movieItem(id)
  if (!item) return null
  const inSeries = id === MOVIE_BASE + 9 || id === MOVIE_BASE + 10
  const d = {
    ...item,
    genres: item.genre_ids.map(g => ({ id: g, name: GENRE_NAMES[g] || 'Drama' })),
    runtime: 110 + (id % 30),
    status: 'Released',
    tagline: '',
    homepage: '',
    budget: 0,
    revenue: 0,
    imdb_id: null,
    origin_country: [{ ko: 'KR', cn: 'HK', ja: 'JP', en: 'US' }[item.original_language]],
    production_companies: [],
    production_countries: [],
    spoken_languages: [{ iso_639_1: item.original_language, english_name: item.original_language, name: item.original_language }],
    belongs_to_collection: inSeries ? { id: COLLECTION_ID, name: 'Train to Busan Collection', poster_path: '/e2e-collection.jpg', backdrop_path: null } : null,
  }
  const extra = {
    credits: credits(id),
    images: media('movie', id),
    videos: { results: [] },
    keywords: { keywords: hiddenKeywords(id) || [{ id: 3, name: 'family' }] },
    recommendations: listPage(hiddenKeywords(id) ? HIDDEN.filter(m => m.media_type === 'movie' && m.id !== id) : allMovies().filter(m => m.id !== id && sameRealm(m, item)), {}),
    'watch/providers': providers,
    release_dates: { results: [] },
  }
  for (const a of append) if (extra[a]) d[a] = extra[a]
  return { d, extra }
}

function season(tvId, n) {
  const det = tvDetail(tvId)
  if (!det) return null
  const s = det.d.seasons.find(x => x.season_number === n)
  if (!s) return null
  return {
    _id: `s${tvId}${n}`, id: s.id, name: s.name, season_number: n, air_date: s.air_date, poster_path: s.poster_path, overview: '',
    episodes: Array.from({ length: s.episode_count }, (_, k) => ({
      id: tvId * 1000 + n * 100 + k, episode_number: k + 1, season_number: n, name: `Episode ${k + 1}`,
      air_date: s.air_date, runtime: 60, overview: '', still_path: null, vote_average: 8, vote_count: 10, show_id: tvId,
    })),
  }
}

function person(id, append = []) {
  const p = personItem(id)
  if (!p) return null
  const d = {
    ...p,
    biography: `${p.name} is a fictional performer used by the end-to-end tests.`,
    birthday: '1985-04-12', deathday: null, place_of_birth: 'Seoul', also_known_as: [], homepage: null, imdb_id: null,
  }
  const tv = allTv().filter(t => h(t.id, id) % 3 === 0).slice(0, 6)
  // Someone at home in both realms: + is offered only for a realm's own titles
  const abroad = allTv().filter(t => t.original_language === 'en' && !tv.some(o => o.id === t.id)).slice(0, 3)
  const extra = {
    combined_credits: {
      cast: [...[...tv, ...abroad].map((t, k) => ({ ...t, character: `Role ${k + 1}`, credit_id: `p${id}${k}`, episode_count: 16 })),
        { ...movieItem(MOVIE_BASE + 1 + (id % MOVIES.length)), character: 'Lead', credit_id: `pm${id}` }],
      crew: [],
    },
    images: { profiles: [{ file_path: p.profile_path, width: 300, height: 450, aspect_ratio: 0.667 }] },
    external_ids: {},
  }
  for (const a of append) if (extra[a]) d[a] = extra[a]
  return d
}

/** Answers one /api/tmdb request: { status, body }. */
export function tmdbResponse(params) {
  const { path = '', ...q } = params
  const append = String(q.append_to_response || '').split(',').filter(Boolean)
  let m
  const ok = body => ({ status: 200, body })
  const notFound = { status: 404, body: { success: false, status_code: 34, status_message: 'The resource you requested could not be found.' } }

  if (path.startsWith('discover/') && q.with_keywords && /\b170389\b/.test(q.without_keywords || '')) return ok(listPage(hiddenList(path.slice(9), q), q)) // Helheim asks
  if (path.startsWith('discover/') && q.with_keywords) return ok(listPage([], q)) // none of these is an erotic title
  if ((m = path.match(/^discover\/(tv|movie)$/))) return ok(discover(m[1], q))
  if ((m = path.match(/^trending\/(tv|movie)\/(day|week)$/))) return ok(listPage(rotate(m[1] === 'movie' ? allMovies() : allTv(), m[2]), q))
  if ((m = path.match(/^search\/(tv|movie|person)$/))) {
    const term = norm(q.query)
    const items = m[1] === 'tv' ? [...allTv(), ...HIDDEN.filter(i => i.media_type === 'tv')] : m[1] === 'movie' ? [...allMovies(), ...HIDDEN.filter(i => i.media_type === 'movie')] : PEOPLE.map((_, i) => personItem(PERSON_BASE + 1 + i))
    return ok(listPage(items.filter(it => [it.name, it.original_name, it.title, it.original_title].some(t => t && norm(t).includes(term))), q))
  }
  if ((m = path.match(/^genre\/(tv|movie)\/list$/)))
    return ok({ genres: (m[1] === 'tv' ? [10759, 35, 80, 18, 10751, 9648, 10765, 10766, 10768] : [28, 12, 35, 80, 18, 14, 36, 27, 10402, 9648, 10749, 878, 53, 10752]).map(id => ({ id, name: GENRE_NAMES[id] })) })
  if ((m = path.match(/^tv\/(\d+)$/))) { const r = tvDetail(Number(m[1]), append); return r ? ok(r.d) : notFound }
  if ((m = path.match(/^tv\/(\d+)\/(credits|images|videos|keywords|recommendations|watch\/providers)$/))) {
    const r = tvDetail(Number(m[1])); return r ? ok(r.extra[m[2]]) : notFound
  }
  if ((m = path.match(/^tv\/(\d+)\/season\/(\d+)$/))) { const s = season(Number(m[1]), Number(m[2])); return s ? ok(s) : notFound }
  if ((m = path.match(/^tv\/(\d+)\/season\/(\d+)\/episode\/(\d+)$/))) {
    const ep = season(Number(m[1]), Number(m[2]))?.episodes[Number(m[3]) - 1]
    return ep ? ok({ ...ep, crew: [], guest_stars: [] }) : notFound
  }
  if ((m = path.match(/^movie\/(\d+)$/))) { const r = movieDetail(Number(m[1]), append); return r ? ok(r.d) : notFound }
  if ((m = path.match(/^movie\/(\d+)\/(credits|images|videos|keywords|recommendations|watch\/providers)$/))) {
    const r = movieDetail(Number(m[1])); return r ? ok(r.extra[m[2]]) : notFound
  }
  if ((m = path.match(/^collection\/(\d+)$/))) {
    if (Number(m[1]) !== COLLECTION_ID) return notFound
    return ok({ id: COLLECTION_ID, name: 'Train to Busan Collection', overview: '', poster_path: '/e2e-collection.jpg', backdrop_path: null, parts: [movieItem(MOVIE_BASE + 9), movieItem(MOVIE_BASE + 10)] })
  }
  if ((m = path.match(/^person\/(\d+)$/))) { const p = person(Number(m[1]), append); return p ? ok(p) : notFound }
  return { status: 400, body: { message: 'Path not allowed' } }
}

export const tmdbFixtures = { tvItem, movieItem }
