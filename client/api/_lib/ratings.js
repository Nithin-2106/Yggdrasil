// The other ratings on a title's page: IMDb and Rotten Tomatoes, looked up at
// OMDb (OMDB_KEY), and the MyDramaList one, which people type in themselves.
import { z } from 'zod'
import TitleRating from './models/TitleRating.js'
import MdlRating from './models/MdlRating.js'
import { HttpError } from './codes.js'

const DAY = 24 * 60 * 60 * 1000
// OMDb's free key answers about 1,000 times a day, so what it said is kept:
// a rating for three days, "nothing yet" for one
const KEEP = { some: 3 * DAY, none: DAY }
// Beside your own scores an older one does as well
const KEEP_MANY = { some: 45 * DAY, none: 14 * DAY }
const LOOKUPS = 12 // at most, for one call about many titles
const AT_ONCE = 4
const ENOUGH_TIME = 5000
const TIMEOUT = 7000
const PAUSE = 15 * 60 * 1000 // once the day's lookups are used up
const MAX_MDL = 5000

const kind = z.enum(['tv', 'movie', 'anime']) // anime: AniList's number, the others TMDB's
const titleKey = z.string().regex(/^(tv|movie):[1-9]\d{0,9}$/)
const score = z.number().min(1).max(10).transform(n => Math.round(n * 10) / 10)
const votes = z.number().int().min(0).max(99_999_999).default(0)

export const ratingsQuery = z.object({ kind, id: z.coerce.number().int().positive().max(9_999_999_999) })
export const manyQuery = z.object({ titles: z.string().max(2000).transform(s => [...new Set(s.split(','))]).pipe(z.array(titleKey).min(1).max(100)) })
export const mdlChange = z.object({ title: titleKey, score: score.nullable(), votes })

const OMDB = 'https://www.omdbapi.com/'
// An address holds a key, so it must not end up in an error
async function ask(url) {
  const res = await fetch(url, { signal: AbortSignal.timeout(TIMEOUT) })
  if (res.status === 404) return null
  if (!res.ok) throw Object.assign(new Error(`HTTP ${res.status}`), { refused: url.startsWith(OMDB) && [401, 429].includes(res.status) })
  return res.json()
}

const number = v => { const n = Number(String(v ?? '').replace(/[,%]/g, '')); return Number.isFinite(n) && n > 0 ? n : 0 }
/** OMDb's answer as we keep it. */
export function readOmdb(d) {
  if (d?.Response !== 'True') return { imdb: null, rt: null }
  const imdb = number(d.imdbRating)
  const rt = (Array.isArray(d.Ratings) ? d.Ratings : []).find(r => r?.Source === 'Rotten Tomatoes')?.Value
  return { imdb: imdb ? { score: imdb, votes: number(d.imdbVotes) } : null, rt: /^\d{1,3}%$/.test(rt || '') ? parseInt(rt, 10) : null }
}

const hasSome = r => !!r?.imdb || r?.rt != null
const fresh = (kept, keep) => !!kept?.at && Date.now() - kept.at < (hasSome(kept) ? keep.some : keep.none)
/** IMDb's number for a title: TMDB knows its own, arm.haglund.dev AniList's (every season has its series' one). */
async function imdbIdOf(_id) {
  const [k, id] = _id.split(':')
  if (k === 'anime') return (await ask(`https://arm.haglund.dev/api/v2/ids?source=anilist&id=${id}&include=imdb`))?.imdb
  return (await ask(`https://api.themoviedb.org/3/${k}/${id}/external_ids?api_key=${encodeURIComponent(process.env.TMDB_KEY)}`))?.imdb_id
}
/** Asks for the IMDb number (once), then OMDb, and keeps the answer. Throws when one doesn't answer. */
async function lookUp(_id, kept) {
  const imdbId = kept?.imdbId || await imdbIdOf(_id)
  const known = /^tt\d{5,12}$/.test(imdbId || '') ? imdbId : null
  let found = { imdb: null, rt: null }
  if (known) {
    try {
      const answer = await ask(`${OMDB}?i=${known}&apikey=${encodeURIComponent(process.env.OMDB_KEY)}`)
      // (It also says 'False' when something went wrong: what we had stays)
      found = answer?.Response !== 'True' && hasSome(kept) ? { imdb: kept.imdb, rt: kept.rt } : readOmdb(answer)
    } catch (err) {
      if (!kept?.imdbId) await TitleRating.updateOne({ _id }, { $set: { imdbId: known } }, { upsert: true })
      throw err
    }
  }
  await TitleRating.updateOne({ _id }, { $set: { imdbId: known, ...found, at: new Date() } }, { upsert: true })
  return found
}
// After a refusal (the key's, or the day's limit) nothing is asked for a while
let quiet = { key: null, until: 0 }
const isQuiet = () => quiet.key === process.env.OMDB_KEY && Date.now() < quiet.until
const note = err => {
  if (err?.refused) quiet = { key: process.env.OMDB_KEY, until: Date.now() + PAUSE }
  console.error('Ratings lookup failed:', err?.name === 'TimeoutError' ? 'timed out' : /^HTTP \d+$/.test(err?.message) ? err.message : 'no answer')
}
const isOn = () => !!process.env.OMDB_KEY && !!process.env.TMDB_KEY

/** → { state: 'ok' | 'off' (no key set) | 'down', imdb: { score, votes } | null, rt: 0–100 | null } */
export async function getRatings({ kind: k, id }) {
  const _id = `${k}:${id}`
  const say = (state, r) => ({ state, imdb: r?.imdb ?? null, rt: r?.rt ?? null })
  if (!isOn()) return say('off')
  const kept = await TitleRating.findById(_id).lean()
  if (fresh(kept, KEEP)) return say('ok', kept)
  if (!isQuiet()) {
    try { return say('ok', await lookUp(_id, kept)) } catch (err) { note(err) }
  }
  return kept?.at ? say('ok', kept) : say('down')
}

/**
 * IMDb's ratings of many titles: what is kept, and a few more looked up.
 * → { state: 'down' when some couldn't be, imdb: { 'tv:1': 8.6 }, left: how many are still to look up }
 */
export async function getManyImdb(titles) {
  if (!isOn()) return { state: 'off', imdb: {}, left: 0 }
  const kept = new Map((await TitleRating.find({ _id: { $in: titles } }).lean()).map(r => [r._id, r]))
  const imdb = {}, put = (t, r) => { if (r?.imdb) imdb[t] = r.imdb.score }
  titles.forEach(t => put(t, kept.get(t)))
  const todo = titles.filter(t => !fresh(kept.get(t), KEEP_MANY)), until = Date.now() + ENOUGH_TIME
  let next = 0, done = 0, failed = 0
  const work = async () => {
    while (!isQuiet() && next < Math.min(todo.length, LOOKUPS) && Date.now() < until) {
      const t = todo[next++]
      try { put(t, await lookUp(t, kept.get(t))); done++ } catch (err) { if (!failed++) note(err); else if (!isQuiet()) note(err) }
    }
  }
  await Promise.all(Array.from({ length: AT_ONCE }, work))
  return { state: failed || (todo.length && isQuiet()) ? 'down' : 'ok', imdb, left: todo.length - done }
}

// ── MyDramaList, as typed in ────────────────────────────────────────────────
/** { "tv:94796": { score, votes } } */
export async function getMdl(userId) {
  const all = await MdlRating.find({ userId }).lean()
  return Object.fromEntries(all.map(r => [r.title, { score: r.score, votes: r.votes || 0 }]))
}

export async function changeMdl(userId, { title, score: s, votes: v }) {
  if (s === null) await MdlRating.deleteOne({ userId, title })
  else {
    const { matchedCount } = await MdlRating.updateOne({ userId, title }, { $set: { score: s, votes: v } })
    if (!matchedCount) {
      if (await MdlRating.countDocuments({ userId }) >= MAX_MDL) throw new HttpError(400, `You can keep up to ${MAX_MDL.toLocaleString('en')} MyDramaList ratings.`)
      await MdlRating.updateOne({ userId, title }, { $set: { score: s, votes: v } }, { upsert: true })
    }
  }
  return getMdl(userId)
}

const rowSchema = z.object({ title: titleKey, score, votes: votes.catch(0) })
/** The MyDramaList part of a backup file, or null when it has none (it is older than them). */
export function readMdl(file) {
  if (!file.mdl || typeof file.mdl !== 'object' || Array.isArray(file.mdl)) return null
  return Object.entries(file.mdl).slice(0, MAX_MDL).map(([title, r]) => rowSchema.safeParse({ ...r, title })).filter(r => r.success).map(r => r.data)
}

/** Puts them back; without `replace` only those that aren't there now. */
export async function restoreMdl(userId, list, { replace }, opt) {
  if (replace) await MdlRating.deleteMany({ userId }, opt)
  if (list.length) await MdlRating.bulkWrite(list.map(({ title, ...r }) => ({ updateOne: { filter: { userId, title }, update: { $setOnInsert: r }, upsert: true } })), opt)
}
