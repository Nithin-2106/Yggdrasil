// Made-up titles for Helheim: TMDB calls them erotic, three of them must
// never be shown (one says so in its words, two only in their keywords). They are in
// no other realm's lists; a search finds them everywhere, as TMDB's would.
const BASE = 91000
const NAMES = ['Lantern House', 'The Night Ledger', 'Salt and Silk', 'Velvet Tide', 'The Glass Orchard', 'Slow Embers', 'Harbour of Moths', 'The Quiet Tenant', 'Red Umbrella', 'After the Rain Bell', 'A Room for Winter', 'The Painter’s Wife']
const LANGS = ['ko', 'ja', 'en', 'cn']
const EROTIC = { id: 155477, name: 'softcore' }

function item(id, name, kind, i, overview) {
const date = new Date(Date.now() - (60 + i * 200) * 86_400_000).toISOString().slice(0, 10) // the first two within the past year
  return {
    adult: false, id, overview: overview || `${name} is a made-up story about grown-ups, used by the end-to-end tests.`,
    original_language: LANGS[i % 4], origin_country: [['KR', 'JP', 'US', 'HK'][i % 4]], genre_ids: [18, ...(kind === 'movie' ? [10749] : [])],
    poster_path: `/e2e-hid-${id}.jpg`, backdrop_path: `/e2e-hid-backdrop-${id}.jpg`, vote_average: 5.5 + (i % 20) / 10, vote_count: 900 - i * 20, popularity: 90 - i, media_type: kind,
    ...(kind === 'movie' ? { title: name, original_title: name, release_date: date, video: false } : { name, original_name: name, first_air_date: date }),
  }
}
export const HIDDEN = [
  ...NAMES.map((n, i) => item(BASE + i, n, 'movie', i)),
  ...NAMES.slice(0, 6).map((n, i) => item(BASE + 100 + i, `${n}: The Series`, 'tv', i)),
  item(BASE + 200, 'Lantern Barred', 'movie', 3, 'A teacher and a high school student.'),
  item(BASE + 201, 'Lantern Untold', 'movie', 4),
  item(BASE + 202, 'Lantern Brothers', 'movie', 4),
]
const ofKind = kind => HIDDEN.filter(i => i.media_type === kind)
/** What discover answers when Helheim asks (it leaves the barred keywords out itself). */
export const hiddenList = (kind, q) => {
  const date = i => i.release_date || i.first_air_date, langs = (q.with_original_language || '').split('|'), field = kind === 'movie' ? 'primary_release_date' : 'first_air_date'
  return ofKind(kind).filter(i => i.id <= BASE + 200 && langs.includes(i.original_language) && (!q[`${field}.gte`] || date(i) >= q[`${field}.gte`]) && (!q[`${field}.lte`] || date(i) <= q[`${field}.lte`]))
}
export const hiddenItem = (kind, id) => ofKind(kind).find(i => i.id === id)
export const hiddenKeywords = id => (id >= BASE && id < BASE + 300 ? [EROTIC, ...(id === BASE + 201 ? [{ id: 6270, name: 'high school' }] : []), ...(id === BASE + 202 ? [{ id: 289844, name: "boys' love (bl)" }] : [])] : null)
