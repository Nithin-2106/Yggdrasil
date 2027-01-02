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
const TIMEOUT = 7000
const MAX_MDL = 5000

const kind = z.enum(['tv', 'movie'])
const titleKey = z.string().regex(/^(tv|movie):[1-9]\d{0,9}$/)
const score = z.number().min(1).max(10).transform(n => Math.round(n * 10) / 10)
const votes = z.number().int().min(0).max(99_999_999).default(0)

export const ratingsQuery = z.object({ kind, id: z.coerce.number().int().positive().max(9_999_999_999) })
export const mdlChange = z.object({ title: titleKey, score: score.nullable(), votes })

// An address holds a key, so it must not end up in an error
async function ask(url) {
  const res = await fetch(url, { signal: AbortSignal.timeout(TIMEOUT) })
  if (res.status === 404) return null
  if (!res.ok) throw new Error(`HTTP ${res.status}`)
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

/** → { state: 'ok' | 'off' (no key set) | 'down', imdb: { score, votes } | null, rt: 0–100 | null } */
export async function getRatings({ kind: k, id }) {
  const key = process.env.OMDB_KEY, tmdb = process.env.TMDB_KEY, _id = `${k}:${id}`
  const say = (state, r) => ({ state, imdb: r?.imdb ?? null, rt: r?.rt ?? null })
  if (!key || !tmdb) return say('off')
  const kept = await TitleRating.findById(_id).lean()
  if (kept && Date.now() - kept.at < (kept.imdb || kept.rt != null ? KEEP.some : KEEP.none)) return say('ok', kept)
  try {
    const imdbId = kept?.imdbId || (await ask(`https://api.themoviedb.org/3/${k}/${id}/external_ids?api_key=${encodeURIComponent(tmdb)}`))?.imdb_id
    const known = /^tt\d{5,12}$/.test(imdbId || '') ? imdbId : null
    const found = known ? readOmdb(await ask(`https://www.omdbapi.com/?i=${known}&apikey=${encodeURIComponent(key)}`)) : { imdb: null, rt: null }
    await TitleRating.updateOne({ _id }, { $set: { imdbId: known, ...found, at: new Date() } }, { upsert: true })
    return say('ok', found)
  } catch (err) {
    console.error('Ratings lookup failed:', err?.name === 'TimeoutError' ? 'timed out' : /^HTTP \d+$/.test(err?.message) ? err.message : 'no answer')
    return kept ? say('ok', kept) : say('down')
  }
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
