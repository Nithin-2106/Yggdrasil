// Deterministic fake AniList: a fixed catalogue of anime and manga with
// every field the app asks for, exposed as the GraphQL root the stub
// executes queries against (see graphql.js).

const ANIME = [
  ["Sousou no Frieren", "Frieren: Beyond Journey's End", '葬送のフリーレン'],
  ['Hagane no Renkinjutsushi: FULLMETAL ALCHEMIST', 'Fullmetal Alchemist: Brotherhood', '鋼の錬金術師'],
  ['Steins;Gate', 'Steins;Gate', 'シュタインズ・ゲート'],
  ['Cowboy Bebop', 'Cowboy Bebop', 'カウボーイビバップ'],
  ['Mob Psycho 100', 'Mob Psycho 100', 'モブサイコ100'],
  ['Vinland Saga', 'Vinland Saga', 'ヴィンランド・サガ'],
  ['SPY×FAMILY', 'SPY x FAMILY', 'SPY×FAMILY'],
  ['Odd Taxi', 'ODDTAXI', 'オッドタクシー'],
  ['Made in Abyss', 'Made in Abyss', 'メイドインアビス'],
  ['Mushishi', 'Mushi-Shi', '蟲師'],
  ['Haikyuu!!', 'Haikyu!!', 'ハイキュー!!'],
  ['Violet Evergarden', 'Violet Evergarden', 'ヴァイオレット・エヴァーガーデン'],
  ['Ping Pong THE ANIMATION', 'Ping Pong the Animation', 'ピンポン'],
  ['Monster', 'Monster', 'モンスター'],
  ['3-gatsu no Lion', 'March Comes In Like a Lion', '3月のライオン'],
  ['Kusuriya no Hitorigoto', 'The Apothecary Diaries', '薬屋のひとりごと'],
  ['Dungeon Meshi', 'Delicious in Dungeon', 'ダンジョン飯'],
  ['Bocchi the Rock!', 'BOCCHI THE ROCK!', 'ぼっち・ざ・ろっく！'],
  ['Shingeki no Kyojin', 'Attack on Titan', '進撃の巨人'],
  ['Kimetsu no Yaiba', 'Demon Slayer: Kimetsu no Yaiba', '鬼滅の刃'],
  ['Jujutsu Kaisen', 'JUJUTSU KAISEN', '呪術廻戦'],
  ['Chainsaw Man', 'Chainsaw Man', 'チェンソーマン'],
  ['Kaguya-sama wa Kokurasetai', 'Kaguya-sama: Love is War', 'かぐや様は告らせたい'],
  ['Natsume Yuujinchou', "Natsume's Book of Friends", '夏目友人帳'],
  ['Hyouka', 'Hyouka', '氷菓'],
  ['Tengen Toppa Gurren Lagann', 'Gurren Lagann', '天元突破グレンラガン'],
  ['Shoujo Shuumatsu Ryokou', "Girls' Last Tour", '少女終末旅行'],
  ['Uchouten Kazoku', 'The Eccentric Family', '有頂天家族'],
  ['Yuru Camp△', 'Laid-Back Camp', 'ゆるキャン△'],
  ['Kaiju 8-gou', 'Kaiju No. 8', '怪獣８号'],
  ['Dandadan', 'DAN DA DAN', 'ダンダダン'],
  ['Hikaru ga Shinda Natsu', 'The Summer Hikaru Died', '光が死んだ夏'],
  ['Kusuriya no Hitorigoto 2nd Season', 'The Apothecary Diaries Season 2', '薬屋のひとりごと 第2期'],
  ['Kimi ni Todoke', 'Kimi ni Todoke: From Me to You', '君に届け'],
  ['Shirobako', 'SHIROBAKO', 'SHIROBAKO'],
  ['Kemono no Souja Erin', 'The Beast Player Erin', '獣の奏者 エリン'],
  ['Hibike! Euphonium', 'Sound! Euphonium', '響け！ユーフォニアム'],
  ['Sono Bisque Doll wa Koi wo Suru', 'My Dress-Up Darling', 'その着せ替え人形は恋をする'],
  ['Ookami to Koushinryou', 'Spice and Wolf', '狼と香辛料'],
  ['Mononoke', 'Mononoke', 'モノノ怪'],
  ['Yofukashi no Uta', 'Call of the Night', 'よふかしのうた'],
  ['Tasogare Out Focus', 'Twilight Out of Focus', '黄昏アウトフォーカス'],
]

const MANGA = [
  ['Berserk', 'Berserk', 'ベルセルク', 'JP'],
  ['Vagabond', 'Vagabond', 'バガボンド', 'JP'],
  ['Oyasumi Punpun', 'Goodnight Punpun', 'おやすみプンプン', 'JP'],
  ['Na Honjaman Level Up', 'Solo Leveling', '나 혼자만 레벨업', 'KR'],
  ['Kami no Tou', 'Tower of God', '신의 탑', 'KR'],
  ['Jeonjijeok Dokja Sijeom', "Omniscient Reader's Viewpoint", '전지적 독자 시점', 'KR'],
  ['Oegwi', 'Lookism', '외모지상주의', 'KR'],
  ['Quanzhi Gaoshou', "The King's Avatar", '全职高手', 'CN'],
  ['Yao Shen Ji', 'Tales of Demons and Gods', '妖神记', 'CN'],
  ['Yotsuba to!', 'Yotsuba&!', 'よつばと！', 'JP'],
  ['Kingdom', 'Kingdom', 'キングダム', 'JP'],
  ['Hirayasumi', 'Hirayasumi', 'ひらやすみ', 'JP'],
  ['Blue Period', 'Blue Period', 'ブルーピリオド', 'JP'],
  ['Sakamoto Days', 'SAKAMOTO DAYS', 'SAKAMOTO DAYS', 'JP'],
  ['Wind Breaker', 'Wind Breaker', '윈드브레이커', 'KR'],
  ['Hwasan Gwihwan', 'Return of the Mount Hua Sect', '화산귀환', 'KR'],
  ['Na Honjaman Manlep Newbie', 'Solo Max-Level Newbie', '나 혼자 만렙 뉴비', 'KR'],
  ['Jeonhyeon Changdo', 'The Breaker', '브레이커', 'KR'],
  ['Mo Dao Zu Shi', 'Grandmaster of Demonic Cultivation', '魔道祖师', 'CN'],
  ['Tian Guan Ci Fu', "Heaven Official's Blessing", '天官赐福', 'CN'],
  ['Hai to Gensou no Grimgar', 'Grimgar of Fantasy and Ash', '灰と幻想のグリムガル', 'JP'],
  ['Dungeon Meshi', 'Delicious in Dungeon', 'ダンジョン飯', 'JP'],
  ['Chi.: Chikyuu no Undou ni Tsuite', 'Orb: On the Movements of the Earth', 'チ。―地球の運動について―', 'JP'],
  ['Kaijuu 8-gou', 'Kaiju No. 8', '怪獣８号', 'JP'],
  ['Shuumatsu no Valkyrie', 'Record of Ragnarok', '終末のワルキューレ', 'JP'],
  ['Pluto', 'Pluto', 'PLUTO', 'JP'],
  ['20th Century Boys', '20th Century Boys', '20世紀少年', 'JP'],
  ['Honey and Clover', 'Honey and Clover', 'ハチミツとクローバー', 'JP'],
  ['Sun-Ken Rock', 'Sun-Ken Rock', 'サンケンロック', 'JP'],
  ['Sekai Ichi no Hanayome', 'The Greatest Estate Developer', '역대급 영지 설계사', 'KR'],
  ['Eleceed', 'Eleceed', '일렉시드', 'KR'],
  ['Nano Machine', 'Nano Machine', '나노마신', 'KR'],
  ['Wu Dong Qian Kun', 'Martial Universe', '武动乾坤', 'CN'],
  ['Sanxian Mo', 'Bai Lian Cheng Shen', '百炼成神', 'CN'],
  ['Kanojo, Okarishimasu', 'Rent-A-Girlfriend', '彼女、お借りします', 'JP'],
  ['Hikaru no Go', 'Hikaru no Go', 'ヒカルの碁', 'JP'],
  ['Akane-banashi', 'Akane-banashi', 'あかね噺', 'JP'],
  ['Ruri Dragon', 'Ruri Dragon', 'ルリドラゴン', 'JP'],
  ['Gachiakuta', 'Gachiakuta', 'ガチアクタ', 'JP'],
  ['Kagurabachi', 'Kagurabachi', 'カグラバチ', 'JP'],
]

// Twice as many titles as names above (each gets a sequel), so every Archive
// view has more than one page.
ANIME.push(...ANIME.map(([r, e, n]) => [`${r} 2nd Season`, `${e} Season 2`, `${n} 第2期`]))
MANGA.push(...MANGA.map(([r, e, n, c]) => [`${r} Part 2`, `${e}: Part 2`, `${n} 2`, c]))

const GENRES = ['Action', 'Adventure', 'Comedy', 'Drama', 'Fantasy', 'Mystery', 'Romance', 'Sci-Fi', 'Slice of Life', 'Sports', 'Supernatural', 'Thriller', 'Psychological', 'Music', 'Horror']
const TAGS = ['Male Protagonist', 'Female Protagonist', 'Ensemble Cast', 'Coming of Age', 'Found Family', 'Time Skip', 'Iyashikei', 'Swordplay', 'Magic', 'Tragedy', 'Urban Fantasy', 'Historical']
const STUDIOS = ['MADHOUSE', 'BONES', 'Kyoto Animation', 'WIT STUDIO', 'MAPPA', 'Production I.G', 'Shaft', 'Trigger', 'CloverWorks', 'Science SARU']
const PEOPLE = ['Keiko Mori', 'Daichi Aoyama', 'Haruto Saeki', 'Mei Kuroda', 'Ren Fujiwara', 'Aya Ishikawa', 'Sota Inoue', 'Yui Tachibana', 'Kenji Nakamura', 'Rina Hoshino']
const CHARACTERS = ['Aiko Shirai', 'Takumi Ren', 'Lio Varga', 'Mira Hollow', 'Kaito Mizuno', 'Sena Akagi', 'Oren Vale', 'Nanami Kurosaki', 'Juro Tsukishima', 'Ilsa Brandt', 'Hana Midori', 'Toma Yagi']

export const ANIME_BASE = 1000
export const MANGA_BASE = 5000
export const CHARACTER_BASE = 90000
export const STAFF_BASE = 80000

// Small integer hash, so every "random" choice is the same on every run.
const h = (n, salt = 0) => {
  let x = (n * 2654435761 + salt * 40503) >>> 0
  x = (x ^ (x >>> 15)) >>> 0; x = Math.imul(x, 2246822519) >>> 0
  return (x ^ (x >>> 13)) >>> 0
}
const pick = (arr, n, salt) => arr[h(n, salt) % arr.length]

export const image = (kind, id, size = 'large') =>
  `https://s4.anilist.co/file/anilistcdn/${kind}/${size}/bx${id}-e2e.png`

const DAY = 86400
const now = () => Math.floor(Date.now() / 1000)

function catalogEntry(id) {
  if (id > ANIME_BASE && id <= ANIME_BASE + ANIME.length) return { type: 'ANIME', i: id - ANIME_BASE - 1, row: ANIME[id - ANIME_BASE - 1] }
  if (id > MANGA_BASE && id <= MANGA_BASE + MANGA.length) return { type: 'MANGA', i: id - MANGA_BASE - 1, row: MANGA[id - MANGA_BASE - 1] }
  return null
}

const allIds = type => (type === 'MANGA' ? MANGA : ANIME).map((_, i) => (type === 'MANGA' ? MANGA_BASE : ANIME_BASE) + i + 1)

function connection(items, { page = 1, perPage = 25 } = {}) {
  const start = (page - 1) * perPage
  const slice = items.slice(start, start + perPage)
  return {
    pageInfo: { total: items.length, perPage, currentPage: page, lastPage: Math.max(1, Math.ceil(items.length / perPage)), hasNextPage: start + perPage < items.length },
    nodes: slice.map(x => x.node ?? x),
    edges: slice.map(x => x.edge ?? { node: x.node ?? x }),
  }
}

const cache = new Map()
export function media(id) {
  id = Number(id)
  if (cache.has(id)) return cache.get(id)
  const entry = catalogEntry(id)
  if (!entry) return null
  const { type, i, row } = entry
  const [romaji, english, native, country = 'JP'] = row
  const anime = type === 'ANIME'
  // A few of each are upcoming or still running.
  const status = i % 11 === 10 ? 'NOT_YET_RELEASED' : i % 2 === 1 ? 'RELEASING' : 'FINISHED'
  const year = 2025 - (h(id, 1) % 20)
  const genres = [pick(GENRES, id, 2), pick(GENRES, id, 3), pick(GENRES, id, 4)].filter((g, k, a) => a.indexOf(g) === k)
  const kind = anime ? 'media/anime/cover' : 'media/manga/cover'
  const score = status === 'NOT_YET_RELEASED' ? null : 62 + (h(id, 5) % 30)
  const episodes = anime ? (status === 'NOT_YET_RELEASED' ? null : [12, 13, 24, 25, 26][h(id, 6) % 5]) : null
  const chapters = !anime && status === 'FINISHED' ? 40 + (h(id, 7) % 300) : null
  const m = {
    __typename: 'Media',
    id,
    idMal: id + 30000,
    type,
    format: anime ? (i % 9 === 8 ? 'MOVIE' : 'TV') : country === 'JP' ? 'MANGA' : 'MANGA',
    status,
    title: { romaji, english, native, userPreferred: romaji },
    synonyms: [],
    description: `${english} follows its heroes through a long journey of loss, friendship and growth. <br><br>(Source: E2E fixture)`,
    coverImage: { medium: image(kind, id, 'medium'), large: image(kind, id, 'large'), extraLarge: image(kind, id, 'large'), color: '#e4a15d' },
    bannerImage: `https://s4.anilist.co/file/anilistcdn/media/${anime ? 'anime' : 'manga'}/banner/${id}-e2e.jpg`,
    season: anime ? ['WINTER', 'SPRING', 'SUMMER', 'FALL'][h(id, 8) % 4] : null,
    seasonYear: anime ? year : null,
    startDate: { year, month: 1 + (h(id, 9) % 12), day: 1 + (h(id, 10) % 28) },
    endDate: status === 'FINISHED' ? { year: year + 1, month: 3, day: 20 } : { year: null, month: null, day: null },
    episodes,
    duration: anime ? 24 : null,
    chapters,
    volumes: chapters ? Math.ceil(chapters / 9) : null,
    countryOfOrigin: anime ? 'JP' : country,
    source: anime ? 'MANGA' : 'ORIGINAL',
    isAdult: false,
    isLicensed: true,
    averageScore: score,
    meanScore: score,
    popularity: 900000 - i * 17000,
    favourites: 90000 - i * 1700,
    trending: 400 - i * 7,
    hashtag: null,
    siteUrl: `https://anilist.co/${anime ? 'anime' : 'manga'}/${id}`,
    genres,
    tags: [0, 1, 2].map(k => ({ id: 100 + ((h(id, 20 + k)) % TAGS.length), name: pick(TAGS, id, 20 + k), rank: 90 - k * 15, isMediaSpoiler: false, isGeneralSpoiler: false, category: 'Theme', description: '' }))
      .filter((t, k, a) => a.findIndex(x => x.name === t.name) === k),
    trailer: null,
    isFavourite: false,
    mediaListEntry: null,
    externalLinks: [],
    streamingEpisodes: [],
    rankings: score ? [{ id: id * 10, rank: 1 + i, type: 'RATED', allTime: true, context: 'highest rated all time', year: null, season: null, format: anime ? 'TV' : 'MANGA' }] : [],
    stats: {
      scoreDistribution: [10, 20, 30, 40, 50, 60, 70, 80, 90, 100].map((s, k) => ({ score: s, amount: 20 + k * k * 30 })),
      statusDistribution: ['CURRENT', 'PLANNING', 'COMPLETED', 'DROPPED', 'PAUSED'].map((s, k) => ({ status: s, amount: 5000 - k * 700 })),
    },
    nextAiringEpisode: anime && status !== 'FINISHED'
      ? { id: id * 100, episode: status === 'RELEASING' ? 5 : 1, airingAt: now() + (1 + (h(id, 11) % 6)) * DAY, timeUntilAiring: (1 + (h(id, 11) % 6)) * DAY, mediaId: id }
      : null,
    airingSchedule: ({ page = 1, perPage = 25, notYetAired } = {}) => {
      if (!anime || status === 'FINISHED') return connection([], { page, perPage })
      const first = status === 'RELEASING' ? 1 : 1
      const nodes = Array.from({ length: 12 }, (_, k) => ({ id: id * 100 + k, episode: first + k, airingAt: now() + (k - 4) * 7 * DAY, timeUntilAiring: (k - 4) * 7 * DAY, mediaId: id }))
        .filter(n => !notYetAired || n.airingAt > now())
      return connection(nodes, { page, perPage })
    },
    studios: ({ isMain } = {}) => {
      const list = anime ? [
        { edge: { isMain: true, node: studio(h(id, 12) % STUDIOS.length) }, node: studio(h(id, 12) % STUDIOS.length) },
        { edge: { isMain: false, node: studio((h(id, 12) + 3) % STUDIOS.length) }, node: studio((h(id, 12) + 3) % STUDIOS.length) },
      ] : []
      return connection(isMain ? list.slice(0, 1) : list, { perPage: 25 })
    },
    staff: ({ page = 1, perPage = 25 } = {}) => connection([0, 1, 2, 3].map(k => {
      const s = staff(STAFF_BASE + (h(id, 30 + k) % PEOPLE.length) + 1)
      return { edge: { role: ['Director', 'Original Creator', 'Character Design', 'Music'][k], node: s, id: k }, node: s }
    }).filter((x, k, a) => a.findIndex(y => y.node.id === x.node.id) === k), { page, perPage }),
    characters: ({ page = 1, perPage = 25 } = {}) => connection([0, 1, 2, 3, 4, 5].map(k => {
      const c = character(CHARACTER_BASE + (h(id, 40 + k) % CHARACTERS.length) + 1)
      const va = staff(STAFF_BASE + (h(id, 50 + k) % PEOPLE.length) + 1)
      return { edge: { role: k < 2 ? 'MAIN' : 'SUPPORTING', id: k, node: c, voiceActors: () => (anime ? [va] : []), voiceActorRoles: () => (anime ? [{ voiceActor: va, roleNotes: null }] : []) }, node: c }
    }).filter((x, k, a) => a.findIndex(y => y.node.id === x.node.id) === k), { page, perPage }),
    relations: null, // filled below, once every entry can be built
    recommendations: ({ page = 1, perPage = 25 } = {}) => connection(
      allIds(type).filter(o => o !== id && media(o).status !== 'NOT_YET_RELEASED').slice(h(id, 60) % 10, (h(id, 60) % 10) + 8)
        .map((o, k) => ({ id: id * 1000 + k, rating: 120 - k * 9, userRating: 'NO_RATING', mediaRecommendation: media(o), media: m })),
      { page, perPage }),
    reviews: () => connection([], {}),
  }
  cache.set(id, m)
  // One sequel/prequel link within the catalogue, for the Story map.
  const sibling = (i % 2 === 0 ? id + 1 : id - 1)
  m.relations = () => {
    const s = media(sibling)
    return connection(s ? [{ edge: { relationType: i % 2 === 0 ? 'SEQUEL' : 'PREQUEL', id: id * 7, node: s }, node: s }] : [], {})
  }
  return m
}

function studio(k) {
  return { __typename: 'Studio', id: 500 + k, name: STUDIOS[k], isAnimationStudio: true, siteUrl: null, favourites: 1000 }
}

const staffCache = new Map()
export function staff(id) {
  id = Number(id)
  const k = id - STAFF_BASE - 1
  if (k < 0 || k >= PEOPLE.length) return null
  if (staffCache.has(id)) return staffCache.get(id)
  const full = PEOPLE[k]
  const s = {
    __typename: 'Staff',
    id,
    name: { full, native: null, first: full.split(' ')[0], last: full.split(' ')[1], alternative: [], userPreferred: full },
    image: { medium: image('staff', id, 'medium'), large: image('staff', id, 'large') },
    description: `${full} is a fictional creator used by the end-to-end tests.`,
    primaryOccupations: ['Director', 'Voice Actor'],
    occupations: ['Director'],
    gender: k % 2 ? 'Female' : 'Male',
    age: 30 + k,
    yearsActive: [2005],
    homeTown: 'Tokyo',
    languageV2: 'Japanese',
    favourites: 4000 - k * 100,
    dateOfBirth: { year: 1985, month: 1 + k, day: 10 },
    dateOfDeath: { year: null, month: null, day: null },
    bloodType: null,
    siteUrl: null,
    staffMedia: ({ page = 1, perPage = 25, type } = {}) => connection(
      allIds(type || 'ANIME').filter(mid => h(mid, id) % 4 === 0).slice(0, 8).map(mid => ({ edge: { staffRole: 'Director', node: media(mid) }, node: media(mid) })),
      { page, perPage }),
    characterMedia: ({ page = 1, perPage = 25 } = {}) => connection(
      allIds('ANIME').filter(mid => h(mid, id + 1) % 5 === 0).slice(0, 6).map(mid => ({
        edge: { characterRole: 'MAIN', node: media(mid), characters: [character(CHARACTER_BASE + 1 + (h(mid, id) % CHARACTERS.length))] }, node: media(mid),
      })), { page, perPage }),
    characters: ({ page = 1, perPage = 25 } = {}) => connection([], { page, perPage }),
  }
  staffCache.set(id, s)
  return s
}

const charCache = new Map()
export function character(id) {
  id = Number(id)
  const k = id - CHARACTER_BASE - 1
  if (k < 0 || k >= CHARACTERS.length) return null
  if (charCache.has(id)) return charCache.get(id)
  const full = CHARACTERS[k]
  const c = {
    __typename: 'Character',
    id,
    name: { full, native: null, first: full.split(' ')[0], last: full.split(' ')[1], alternative: [], alternativeSpoiler: [], userPreferred: full },
    image: { medium: image('character', id, 'medium'), large: image('character', id, 'large') },
    description: `${full} is a fictional character used by the end-to-end tests.`,
    gender: k % 2 ? 'Female' : 'Male',
    age: String(16 + k),
    bloodType: null,
    dateOfBirth: { year: null, month: 1 + k, day: 5 },
    favourites: 9000 - k * 300,
    siteUrl: null,
    media: ({ page = 1, perPage = 25, type } = {}) => connection(
      allIds(type || 'ANIME').filter(mid => h(mid, id) % 4 === 0).slice(0, 8).map(mid => ({
        edge: { characterRole: 'MAIN', node: media(mid), voiceActors: () => [staff(STAFF_BASE + 1 + (h(mid, id) % PEOPLE.length))], voiceActorRoles: () => [] }, node: media(mid),
      })), { page, perPage }),
  }
  charCache.set(id, c)
  return c
}

// ── Queries ──────────────────────────────────────────────────────────────
const norm = s => String(s || '').normalize('NFKD').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '')

// Different sorts give different orders, so rails built from several sorts
// (trending, seasonal, explore slices) aren't all the same titles.
const SORT_OFFSET = { TRENDING_DESC: 0, POPULARITY_DESC: 7, SCORE_DESC: 13, START_DATE_DESC: 19, FAVOURITES_DESC: 23, ID: 0, SEARCH_MATCH: 0 }
function sortOffset(sort) {
  const first = [].concat(sort || [])[0]
  if (!first) return 0
  return SORT_OFFSET[first] ?? (h(first.length, first.charCodeAt(0)) % 29)
}

function filterMedia(args) {
  const type = args.type || (args.id_in || args.idMal_in ? null : 'ANIME')
  let ids = type ? allIds(type) : [...allIds('ANIME'), ...allIds('MANGA')]
  let list = ids.map(media)
  if (args.id !== undefined && args.id !== null) list = list.filter(m => m.id === Number(args.id))
  if (args.id_in) { const set = new Set(args.id_in.map(Number)); list = args.id_in.map(Number).filter(i => set.has(i)).map(media).filter(m => m && (!type || m.type === type)) }
  if (args.idMal_in) list = list.filter(m => args.idMal_in.map(Number).includes(m.idMal))
  if (args.id_not_in) list = list.filter(m => !args.id_not_in.map(Number).includes(m.id))
  if (args.countryOfOrigin) list = list.filter(m => m.countryOfOrigin === args.countryOfOrigin)
  if (args.status) list = list.filter(m => m.status === args.status)
  if (args.status_not) list = list.filter(m => m.status !== args.status_not)
  if (args.status_in) list = list.filter(m => args.status_in.includes(m.status))
  if (args.genre) list = list.filter(m => m.genres.includes(args.genre))
  if (args.genre_in?.length) list = list.filter(m => args.genre_in.some(g => m.genres.includes(g)))
  if (args.format) list = list.filter(m => m.format === args.format)
  if (args.format_in?.length) list = list.filter(m => args.format_in.includes(m.format))
  for (const k of ['episodes', 'chapters']) {
    if (args[`${k}_greater`] != null) list = list.filter(m => m[k] > args[`${k}_greater`])
    if (args[`${k}_lesser`] != null) list = list.filter(m => m[k] != null && m[k] < args[`${k}_lesser`])
  }
  if (args.format_not_in?.length) list = list.filter(m => !args.format_not_in.includes(m.format))
  if (args.search) {
    const q = norm(args.search)
    list = list.filter(m => [m.title.romaji, m.title.english, m.title.native, ...m.synonyms].some(t => norm(t).includes(q)))
  } else if (!args.id_in) {
    const off = sortOffset(args.sort) % Math.max(1, list.length)
    list = [...list.slice(off), ...list.slice(0, off)]
  }
  // Asked for what began lately, the made-up titles began this month
  const today = new Date(), ago = today.getFullYear() * 10000 - 10000
  if (args.startDate_greater > ago && args.startDate_lesser == null) list = list.map(m => ({ ...m, startDate: { year: today.getFullYear(), month: today.getMonth() + 1, day: 1 } }))
  return list
}

function page(pageArgs) {
  const { page: p = 1, perPage = 50 } = pageArgs
  const state = { total: 0 }
  const paged = items => {
    state.total = items.length
    // A page past the end (the dashboards read a *random* page of big
    // lists) wraps around, as if the catalogue were as deep as AniList's;
    // pageInfo still says where the real end is.
    const last = Math.max(1, Math.ceil(items.length / perPage))
    const at = p > last ? ((p - 1) % last) + 1 : p
    return items.slice((at - 1) * perPage, at * perPage)
  }
  return {
    __typename: 'Page',
    __last: ['pageInfo'],
    pageInfo: () => ({ total: state.total, perPage, currentPage: p, lastPage: Math.max(1, Math.ceil(state.total / perPage)), hasNextPage: p * perPage < state.total }),
    media: args => paged(filterMedia(args)),
    characters: ({ search, id_in } = {}) => paged(CHARACTERS.map((_, k) => character(CHARACTER_BASE + k + 1))
      .filter(c => (!search || norm(c.name.full).includes(norm(search))) && (!id_in || id_in.includes(c.id)))),
    staff: ({ search, id_in } = {}) => paged(PEOPLE.map((_, k) => staff(STAFF_BASE + k + 1))
      .filter(s => (!search || norm(s.name.full).includes(norm(search))) && (!id_in || id_in.includes(s.id)))),
    airingSchedules: ({ mediaId_in = [], airingAt_greater = 0, airingAt_lesser = Infinity } = {}) => paged(filterMedia({ id_in: mediaId_in, type: 'ANIME' })
      .flatMap(m => [m.status === 'RELEASING' && { id: m.id * 100 + 50, episode: 4, airingAt: now() - 60, mediaId: m.id }, m.nextAiringEpisode]).filter(e => e && e.airingAt > airingAt_greater && e.airingAt < airingAt_lesser)
      .sort((a, b) => a.airingAt - b.airingAt)),
    recommendations: () => paged([]),
    reviews: () => paged([]),
    studios: () => paged([]),
    mediaList: () => paged([]),
    users: () => paged([]),
  }
}

export const root = {
  __typename: 'Query',
  Page: args => page(args),
  Media: args => {
    if (args.id) { const m = media(args.id); return m && (!args.type || m.type === args.type) ? m : null }
    if (args.idMal) return filterMedia({ type: args.type }).find(m => m.idMal === Number(args.idMal)) || null
    return filterMedia(args)[0] || null
  },
  Character: ({ id, search }) => (id ? character(id) : page({}).characters({ search })[0] || null),
  Staff: ({ id, search }) => (id ? staff(id) : page({}).staff({ search })[0] || null),
  GenreCollection: GENRES,
  MediaTagCollection: TAGS.map((name, k) => ({ id: 100 + k, name, category: 'Theme', description: '', isAdult: false, isGeneralSpoiler: false })),
  Studio: ({ id }) => studio(Math.max(0, Number(id) - 500) % STUDIOS.length),
  MediaListCollection: () => ({ lists: [], user: null, hasNextChunk: false }),
  User: () => null,
}

export const fixtureMedia = {
  anime: id => media(ANIME_BASE + id),
  manga: id => media(MANGA_BASE + id),
}
