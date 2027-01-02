// Your scores beside everyone else's, site by site: AniList's for anime and
// manga; TMDB's, IMDb's and the MyDramaList ones you typed in for the rest.
// The Oracle shows all of it; the Info pages use the leanings to say what a
// rating would mean for you (utils/useForYou.js).
import { isTmdbRealm } from '../../utils/tmdbRules'
import { MIN_RATED, creditKey, ratingOf } from './tasteModel'

export const SITES = { tmdb: { mark: 'TMDB', name: 'TMDB' }, al: { mark: 'AniList', name: 'AniList' }, imdb: { mark: 'IMDb', name: 'IMDb' }, mdl: { mark: 'MDL', name: 'MyDramaList' } }
const ORDER = Object.keys(SITES)
const mean = xs => xs.reduce((a, b) => a + b, 0) / xs.length

/** 'tv:94796': the key IMDb's and MyDramaList's ratings go by, or null. */
export const titleKey = e => (isTmdbRealm(e.__type) && e.tmdbId ? `${e.tmdbKind === 'movie' ? 'movie' : 'tv'}:${e.tmdbId}` : null)

/** What each site gives a title, where known. extra: { imdb: { 'tv:1': 8.6 }, mdl: { 'tv:1': { score } } } */
function scoresOf(e, credits, { imdb, mdl } = {}) {
  const key = titleKey(e), all = {
    [key ? 'tmdb' : 'al']: credits?.[creditKey(e)]?.crowd,
    imdb: key && imdb?.[key],
    mdl: e.__type === 'drama' && mdl?.[key]?.score,
  }
  return Object.fromEntries(ORDER.filter(s => Number.isFinite(all[s]) && all[s] > 0).map(s => [s, all[s]]))
}

/** Rows: { e, you, scores: { site: score }, crowd (their average), diff, spread } */
function rowsOf(entries, credits, extra) {
  return entries.flatMap(e => {
    const you = ratingOf(e), scores = scoresOf(e, credits, extra), theirs = Object.values(scores)
    if (you == null || !theirs.length) return []
    const crowd = mean(theirs)
    return [{ e, you, scores, crowd, diff: you - crowd, spread: Math.max(...theirs) - Math.min(...theirs) }]
  })
}

/** Each site with enough of your titles, closest to your taste first: { site, n, off (theirs − yours), gap, near } */
function leaningsOf(rows) {
  return ORDER.flatMap(site => {
    const offs = rows.filter(r => site in r.scores).map(r => r.scores[site] - r.you)
    if (offs.length < MIN_RATED) return []
    return [{ site, n: offs.length, off: mean(offs), gap: mean(offs.map(Math.abs)), near: offs.filter(x => Math.abs(x) < 1.001).length / offs.length }]
  }).sort((a, b) => a.gap - b.gap)
}
export const siteLeanings = (entries, credits, extra) => leaningsOf(rowsOf(entries, credits, extra))

/** What you would probably give a title that a site gives `score`. */
export const forYou = (score, off) => Math.round(Math.max(1, Math.min(10, score - off)) * 10) / 10

export function crowdModel(entries, credits, extra, { minGenre = 3 } = {}) {
  const rows = rowsOf(entries, credits, extra), n = rows.length
  if (n < MIN_RATED) return { n, ready: false }
  const offset = mean(rows.map(r => r.diff))
  const genres = new Map()
  for (const r of rows) for (const name of r.e.genres || []) genres.set(name, [...(genres.get(name) || []), r.diff])
  const byGenre = [...genres]
    .filter(([, diffs]) => diffs.length >= minGenre)
    .map(([genre, diffs]) => ({ genre, n: diffs.length, offset: mean(diffs) }))
    // (One that comes out level with the crowd isn't a difference)
    .filter(g => Math.abs(g.offset - offset) >= 0.4 && Math.abs(g.offset) >= 0.05)
    .sort((a, b) => Math.abs(b.offset - offset) - Math.abs(a.offset - offset))
  return {
    n, ready: true, rows, offset, byGenre, sites: leaningsOf(rows), from: ORDER.filter(s => rows.some(r => s in r.scores)),
    agree: rows.filter(r => Math.abs(r.diff) < 1.001).length / n,
  }
}

const by = pick => (a, b) => pick(b) - pick(a)
/** The ways to look at the rows; `only` leaves out those it isn't about. */
export const VIEWS = [
  { key: 'far', label: 'Furthest from you', order: by(r => Math.abs(r.diff)), only: () => true },
  { key: 'more', label: 'You liked more', order: by(r => r.diff), only: r => r.diff >= 0.5 },
  { key: 'less', label: 'You liked less', order: by(r => -r.diff), only: r => r.diff <= -0.5 },
  { key: 'split', label: 'Sites disagree', order: by(r => r.spread), only: r => r.spread >= 0.5 },
]
