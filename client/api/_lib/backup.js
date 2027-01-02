// Backups: one file holding everything in an account, the copies kept of it,
// and putting one back.
//
// The file (also what "Download" gives and what the monthly email carries):
//   { app, version, exportedAt, username, anime, manga, drama, screen,
//     top10: { anime, manga, drama: { region: slots }, screen: {…}, legends: {…} },
//     legends: { people, bench, history }, mdl, smartLists, history }
// Pictures uploaded in Legends are in it as addresses, not as pictures.
import { gzipSync, gunzipSync } from 'node:zlib'
import mongoose from 'mongoose'
import { z } from 'zod'
import User from './models/User.js'
import AnimeTop10 from './models/AnimeTop10.js'
import MangaTop10 from './models/MangaTop10.js'
import Top10 from './models/Top10.js'
import HistoryEvent from './models/HistoryEvent.js'
import Backup from './models/Backup.js'
import { MEDIA_MODELS, MEDIA_TYPES, EXTERNAL_ID, hasTmdbKind } from './models/mediaModels.js'
import { MEDIA_SCHEMAS } from './schemas/media.js'
import { smartListSchema, MAX_SMART_LISTS } from './schemas/smartLists.js'
import { legendsForBackup, readLegends, restoreLegends } from './legends.js'
import { getMdl, readMdl, restoreMdl } from './ratings.js'
import { animeSlotSchema, mangaSlotSchema, tmdbSlotSchema, byRealmAndRegion, isTop10Region, LEGEND_LISTS } from './schemas/top10.js'
import { sendBackupEmail } from './email.js'
import { HttpError } from './codes.js'

// Copies kept of each kind; the oldest goes when a new one is made
const KEEP = { monthly: 6, manual: 3, before: 2 }
const MAX_HISTORY = 50000
const MAX_TITLES = 10000
const MAX_FILE = 40 * 1024 * 1024

const strip = ({ _id, __v, userId, ...rest }) => rest // eslint-disable-line no-unused-vars

/** Everything in an account as one plain object. */
export async function buildBackup(user, { historyCap = MAX_HISTORY, covers = true } = {}) {
  const [lists, animeTop10, mangaTop10, tmdbTop10, legends, mdl, history] = await Promise.all([
    Promise.all(MEDIA_TYPES.map(type => MEDIA_MODELS[type].find({ userId: user._id }).sort({ title: 1 }).lean())),
    AnimeTop10.findOne({ userId: user._id }).lean(),
    MangaTop10.findOne({ userId: user._id }).lean(),
    Top10.find({ userId: user._id }).lean(),
    legendsForBackup(user._id),
    getMdl(user._id),
    HistoryEvent.find({ userId: user._id }, { _id: 0, realm: 1, externalId: 1, tmdbKind: 1, film: 1, past: 1, title: 1, kind: 1, from: 1, to: 1, at: 1, ...(covers ? { coverImage: 1, status: 1 } : {}) })
      .sort({ at: -1 }).limit(historyCap + 1).lean(),
  ])
  return {
    app: 'Yggdrasil',
    version: 1,
    exportedAt: new Date().toISOString(),
    username: user.username,
    ...Object.fromEntries(MEDIA_TYPES.map((type, i) => [type, lists[i].map(strip)])),
    top10: {
      anime: animeTop10?.entries ?? [],
      manga: mangaTop10?.entries ?? [],
      ...byRealmAndRegion(tmdbTop10),
    },
    legends,
    mdl,
    smartLists: user.smartLists || [],
    history: history.slice(0, historyCap),
    ...(history.length > historyCap ? { historyTruncated: true } : {}),
  }
}

const countsOf = file => Object.fromEntries([...MEDIA_TYPES, 'history'].map(k => [k, file[k].length]))
const filled = slots => (Array.isArray(slots) ? slots : []).some(s => s?.title)
const slotsOf = ({ top10: t }) => [t?.anime, t?.manga, ...Object.values({ ...t?.drama, ...t?.screen, ...t?.legends })]
const isEmpty = file => !file.history.length && !file.smartLists.length && !Object.keys(file.mdl).length && MEDIA_TYPES.every(t => !file[t].length) && !slotsOf(file).some(filled)

/** Lets go of the oldest copies of a kind. */
export async function dropOldCopies(user, kind) {
  const old = await Backup.find({ userId: user._id, kind }, { _id: 1 }).sort({ at: -1, _id: -1 }).skip(KEEP[kind]).lean()
  if (old.length) await Backup.deleteMany({ _id: { $in: old.map(o => o._id) } })
}

/** Saves a copy, in place of the oldest of its kind (unless keepAll). Null when there is nothing to save. */
export async function saveCopy(user, kind, { keepAll = false } = {}) {
  const file = await buildBackup(user)
  if (kind === 'monthly' && isEmpty(file)) return null
  const copy = await Backup.create({ userId: user._id, kind, counts: countsOf(file), data: gzipSync(JSON.stringify(file)) })
  if (!keepAll) await dropOldCopies(user, kind)
  return copy
}

const unzip = data => gunzipSync(Buffer.isBuffer(data) ? data : Buffer.from(data.buffer ?? data), { maxOutputLength: MAX_FILE }).toString('utf8')

/** A stored copy as the object it was. */
export const openCopy = copy => JSON.parse(unzip(copy.data))

/** A file sent by the browser: the text, gzipped, as base64. */
export function openUpload(base64) {
  let file
  try { file = JSON.parse(unzip(Buffer.from(base64, 'base64'))) } catch { throw new HttpError(400, 'That file couldn’t be read. It may be damaged.') }
  if (file?.app !== 'Yggdrasil') throw new HttpError(400, 'That file isn’t a Yggdrasil backup.')
  return file
}

// ── Putting one back ────────────────────────────────────────────────────────
const historySchema = z.object({
  realm: z.enum(MEDIA_TYPES),
  kind: z.enum(['added', 'progress', 'status', 'rating']),
  externalId: z.number().int().nullish().transform(v => v ?? null),
  tmdbKind: z.enum(['tv', 'movie']).nullish(),
  film: z.literal(true).optional().catch(undefined),
  past: z.literal(true).optional().catch(undefined),
  title: z.string().min(1).max(500),
  coverImage: z.string().max(2048).nullish().transform(v => v || ''),
  status: z.string().max(30).nullish().transform(v => v || ''),
  from: z.union([z.number(), z.string().max(30)]).nullish().transform(v => v ?? null),
  to: z.union([z.number(), z.string().max(30)]).nullish().transform(v => v ?? null),
  at: z.coerce.date(),
})

// One title: by its AniList/TMDB number (films apart from series), else its name
const keyOf = (type, e) => {
  const n = 'externalId' in e ? e.externalId : e[EXTERNAL_ID[type]]
  return n != null ? `${type}:${hasTmdbKind(type) ? e.tmdbKind || 'tv' : ''}:${n}` : `${type}:t:${String(e.title).toLowerCase()}`
}
const pastDate = v => { const d = new Date(v); return v && Number.isFinite(d.getTime()) && d <= new Date() ? d : null }
const rows = (v, max) => (Array.isArray(v) ? v.slice(0, max) : [])

/**
 * A file's titles, ready to store. A copy of our own holds what the database
 * already accepted, so it goes back as it was; an uploaded file is checked like
 * anything else sent to the API.
 */
function readTitles(type, file, userId, own) {
  const Model = MEDIA_MODELS[type]
  const seen = new Set()
  const docs = []
  let invalid = 0
  for (const raw of rows(file[type], MAX_TITLES)) {
    const parsed = own ? { success: true, data: raw } : MEDIA_SCHEMAS[type].safeParse(raw)
    if (!parsed.success) { invalid++; continue }
    const data = parsed.data
    const key = keyOf(type, data)
    // (Our own copy may hold two old titles of one name, neither with a number)
    if (seen.has(key) && !own) continue
    seen.add(key)
    const doc = new Model({ ...data, userId }).toObject()
    doc.createdAt = pastDate(raw.createdAt) || new Date()
    doc.updatedAt = pastDate(raw.updatedAt) || doc.createdAt
    docs.push({ key, doc })
  }
  return { docs, invalid }
}

function readSlots(schema, given) {
  const at = new Map(rows(given, 10).map(s => [s?.position, s]))
  return Array.from({ length: 10 }, (_, i) => {
    const s = schema.safeParse(at.get(i + 1) ?? {})
    return { position: i + 1, ...(s.success ? s.data : schema.parse({})) }
  })
}

/** Every Top 10 in a file: [Model, what finds it, its ten slots]. */
function readTop10s(file, userId) {
  const t = file.top10 || {}
  const regions = Object.entries({ ...t.drama, ...t.screen, ...t.legends }).filter(([r]) => isTop10Region(r))
  return [
    [AnimeTop10, { userId }, readSlots(animeSlotSchema, t.anime)],
    [MangaTop10, { userId }, readSlots(mangaSlotSchema, t.manga)],
    ...regions.map(([region, slots]) => [Top10, { userId, region }, readSlots(tmdbSlotSchema, slots)]),
  ].filter(([, , slots]) => filled(slots))
}

// All or nothing where the database can (Atlas); a plain one just runs it
async function together(work) {
  try {
    return await mongoose.connection.transaction(session => work(session))
  } catch (err) {
    if (err?.code !== 20 && !/replica set/i.test(err?.message || '')) throw err
    return work(undefined)
  }
}

/**
 * Puts a file back into an account.
 * mode 'missing': adds what isn't there now and changes nothing else.
 * mode 'replace': makes the account hold exactly what the file does.
 * Returns { added, kept, invalid }: titles added, titles left as they were
 * (missing) and rows that couldn't be read.
 */
export async function restore(user, file, mode, own, day) {
  const userId = user._id
  const replace = mode === 'replace'
  const lists = MEDIA_TYPES.map(type => ({ type, ...readTitles(type, file, userId, own) }))
  const invalid = lists.reduce((n, l) => n + l.invalid, 0)
  const top10s = readTop10s(file, userId)
  const legends = readLegends(file)
  const mdl = readMdl(file)
  const smart = rows(file.smartLists, MAX_SMART_LISTS).map(l => smartListSchema.safeParse(l)).filter(r => r.success).map(r => r.data)
  const history = rows(file.history, MAX_HISTORY).map(e => historySchema.safeParse(e)).filter(r => r.success).map(r => r.data)
  if (!history.length && !smart.length && !top10s.length && !mdl?.length && lists.every(l => !l.docs.length)) throw new HttpError(400, 'There is nothing in that backup to bring back.')

  // A big account's downloaded file holds only its newest history: what is
  // older than that isn't in question, and stays
  const since = replace && file.historyTruncated && history.length ? history.reduce((a, e) => (e.at < a ? e.at : a), history[0].at) : null

  return together(async session => {
    const opt = { session }
    const ids = new Map() // title → the entry that now holds it
    const covers = new Map(lists.flatMap(l => l.docs.map(d => [d.key, d.doc.coverImage])))
    let added = 0
    let kept = 0
    for (const { type, docs } of lists) {
      const Model = MEDIA_MODELS[type]
      const now = await Model.find({ userId }, { [EXTERNAL_ID[type]]: 1, tmdbKind: 1, title: 1 }, opt).lean()
      const have = new Map(now.map(e => [keyOf(type, e), e._id]))
      if (replace) {
        // A title that stays keeps its id, so other open tabs still find it
        for (const d of docs) if (have.has(d.key)) { d.doc._id = have.get(d.key); have.delete(d.key) }
        await Model.collection.deleteMany({ userId }, opt)
      }
      const add = replace ? docs : docs.filter(d => !have.has(d.key))
      if (add.length) await Model.collection.insertMany(add.map(d => d.doc), opt)
      if (!replace) for (const [k, id] of have) ids.set(k, id)
      for (const d of add) ids.set(d.key, d.doc._id)
      added += add.length
      kept += docs.length - add.length
      // Lines already in the history follow a title that came back
      const numbered = replace && !since ? [] : add.filter(d => d.doc[EXTERNAL_ID[type]] != null)
      if (numbered.length) {
        await HistoryEvent.bulkWrite(numbered.map(d => ({
          updateMany: {
            filter: { userId, realm: type, externalId: d.doc[EXTERNAL_ID[type]], ...(hasTmdbKind(type) ? { tmdbKind: d.doc.tmdbKind || 'tv' } : {}) },
            update: { $set: { entryId: d.doc._id } },
          },
        })), opt)
      }
    }

    // (a file from before there were Legends says nothing about them: they stay)
    if (replace) for (const M of [AnimeTop10, MangaTop10, Top10]) await M.deleteMany({ userId, ...(M === Top10 && !legends && { region: { $nin: LEGEND_LISTS } }) }, opt)
    const back = []
    for (const [M, where, entries] of top10s) {
      const there = replace ? null : await M.findOne(where, null, opt).lean()
      if (filled(there?.entries)) continue
      await M.updateOne(where, { $set: { entries } }, { ...opt, upsert: true })
      back.push(where.region)
    }
    if (legends) await restoreLegends(userId, legends, { replace, lists: back, day }, opt)
    if (mdl) await restoreMdl(userId, mdl, { replace }, opt)

    const mine = replace ? [] : user.smartLists || []
    const smartLists = [...mine, ...smart.filter(l => !mine.some(m => m.id === l.id))].slice(0, MAX_SMART_LISTS)
    await User.updateOne({ _id: userId }, { $set: { smartLists } }, opt)

    const line = e => `${keyOf(e.realm, e)}|${e.kind}|${new Date(e.at).getTime()}|${e.to}`
    const there = new Set()
    if (replace) await HistoryEvent.deleteMany({ userId, ...(since && { at: { $gte: since } }) }, opt)
    if (!replace || since) {
      for (const e of await HistoryEvent.find({ userId }, { realm: 1, entryId: 1, externalId: 1, tmdbKind: 1, title: 1, kind: 1, to: 1, at: 1 }, opt).lean()) {
        there.add(line(e))
        const k = keyOf(e.realm, e)
        if (!ids.has(k)) ids.set(k, e.entryId)
      }
    }
    const events = history.filter(e => !there.has(line(e))).map(({ tmdbKind, ...e }) => {
      const k = keyOf(e.realm, { ...e, tmdbKind })
      // Its title may have left the list since: its lines still belong together
      if (!ids.has(k)) ids.set(k, new mongoose.Types.ObjectId())
      // (Downloaded files leave covers out of the history)
      return { ...e, coverImage: e.coverImage || covers.get(k) || '', ...(tmdbKind ? { tmdbKind } : {}), userId, entryId: ids.get(k) }
    })
    if (events.length) await HistoryEvent.collection.insertMany(events, opt)
    return { added, kept, invalid }
  })
}

// ── Every month ─────────────────────────────────────────────────────────────
const CLAIM_MS = 60 * 60 * 1000
const monthOf = (d = new Date()) => d.toISOString().slice(0, 7)

/**
 * Makes this month's copy for every account that has none yet, and emails it
 * to those who asked. Runs daily: once a month's work is done a run finds
 * nothing to do, and what failed or didn't fit is picked up by the next one.
 */
export async function runMonthly({ now = new Date(), budgetMs = 25_000 } = {}) {
  const month = monthOf(now)
  const stop = Date.now() + budgetMs
  const result = { saved: 0, emailed: 0, failed: 0 }
  // Each step is claimed first ("2026-03~<when>"), so two runs at once can't
  // both do it; a claim still there an hour later is from a run that was cut off.
  const set = async (user, field, value) => {
    const { modifiedCount } = await User.updateOne({ _id: user._id, [field]: user[field] ?? null }, { $set: { [field]: value } }, { timestamps: false })
    if (modifiedCount) user[field] = value
    return modifiedCount > 0
  }
  const claim = async (user, field) => {
    if (user[field] === month || Date.now() - Number(user[field]?.split('~')[1] || 0) < CLAIM_MS) return false
    return set(user, field, `${month}~${Date.now()}`)
  }
  const release = (_id, field) => User.updateOne({ _id }, { $unset: { [field]: 1 } }, { timestamps: false })
  const due = await User.find({ $or: [{ backupMonth: { $ne: month } }, { emailBackups: true, backupEmailMonth: { $ne: month } }] }).select('-password').sort({ _id: 1 })
  for (const user of due) {
    if (Date.now() > stop) break
    for (const [field, step] of [
      ['backupMonth', async () => {
        const copy = await saveCopy(user, 'monthly')
        if (copy) result.saved++
        return copy
      }],
      ['backupEmailMonth', async () => {
        const copy = await Backup.findOne({ userId: user._id, kind: 'monthly', at: { $gte: new Date(`${month}-01`) } }).sort({ at: -1 })
        if (!copy) return null
        await sendBackupEmail(user.email, unzip(copy.data), copy.at, MEDIA_TYPES.reduce((n, t) => n + (copy.counts?.[t] || 0), 0))
        result.emailed++
        return copy
      }],
    ]) {
      if (field === 'backupEmailMonth' && !user.emailBackups) continue
      if (!await claim(user, field)) continue
      try {
        // An empty account has nothing to copy yet: look again tomorrow
        if (await step()) await set(user, field, month)
        else await release(user._id, field)
      } catch (err) {
        console.error(`Monthly backup (${field}) failed:`, err?.message || err)
        result.failed++
        await release(user._id, field)
        break
      }
    }
  }
  return result
}
