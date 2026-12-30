// Legends: the Top 10s of favourite actresses and actors. Each of the eight
// lists is a Top10 document like a realm's, so /api/top10/<list> fills and
// reorders it; here is what they have besides: everyone's photo, title and
// note, the bench, and how each list stood in the past.
import { randomBytes } from 'node:crypto'
import { z } from 'zod'
import Legends from './models/Legends.js'
import LegendPhoto from './models/LegendPhoto.js'
import Top10 from './models/Top10.js'
import { LEGEND_LISTS, setSlot } from './schemas/top10.js'
import { HttpError } from './codes.js'

const MAX_DAYS = 1500, MAX_BENCH = 60, MAX_PHOTOS = 200, MAX_PHOTO_BYTES = 400_000
const PHOTO_URL = '/api/account/photo?id='

const list = z.enum(LEGEND_LISTS)
const id = z.number().int().positive()
const name = z.string().trim().min(1).max(200)
const photo = z.string().max(2048).regex(/^(https:\/\/\S+|\/api\/account\/photo\?id=[a-f\d]{32})?$/, 'That isn’t a link to a picture')
const key = z.string().regex(/^(tv|movie):\d{1,10}$/)
const about = z.object({
  name: name.optional(),
  photo: photo.optional(),
  title: z.string().trim().max(36).optional(), // '' shows none; without it the page picks one
  note: z.string().trim().max(120).optional(),
  best: key.optional(),
  hidden: z.array(key).max(300).optional(),
})
const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/)

export const legendsChange = z.discriminatedUnion('do', [
  z.object({ do: z.literal('person'), id, set: about }),
  z.object({ do: z.literal('seat'), list, id, name, photo }),
  z.object({ do: z.literal('bench'), list, id }),
  z.object({ do: z.literal('drop'), list, id }),
  z.object({ do: z.literal('show'), on: z.boolean() }),
])
export const photoUpload = z.object({ data: z.string().min(1).max(MAX_PHOTO_BYTES * 1.4, 'That picture is too big') })

// As a backup file holds it. What can't be read is left out
const perList = v => z.partialRecord(list, v).catch({})
const fileSchema = z.object({
  shown: z.boolean().catch(false),
  people: z.record(z.string(), z.unknown()).catch({}).transform(p => Object.fromEntries(
    Object.entries(p).slice(0, 2000).filter(([k]) => /^\d{1,10}$/.test(k)).map(([k, v]) => [k, about.safeParse(v).data]).filter(([, v]) => v))),
  bench: perList(z.array(id).max(MAX_BENCH)),
  history: perList(z.array(z.object({ d: day, ids: z.array(id.nullable()).max(10) })).max(MAX_DAYS)),
})
/** The Legends part of a backup file, or null when it has none (it is older than the page). */
export const readLegends = file => (file.legends ? fileSchema.safeParse(file.legends).data ?? null : null)

const seated = entries => (entries || []).filter(e => e.tmdbId)
const blank = Array.from({ length: 10 }, (_, i) => ({ position: i + 1, tmdbId: null, title: '', coverImage: '', year: null, type: '' }))
const docsOf = userId => Top10.find({ userId, region: { $in: LEGEND_LISTS } }).lean()

/** Everything the page shows that isn't on TMDB. */
export async function getLegends(userId) {
  let [docs, own] = await Promise.all([docsOf(userId), Legends.findOne({ userId }).lean()])
  if (docs.length < LEGEND_LISTS.length) {
    await Top10.bulkWrite(LEGEND_LISTS.map(region => ({ updateOne: { filter: { userId, region }, update: { $setOnInsert: { entries: blank } }, upsert: true } })), { ordered: false })
    docs = await docsOf(userId)
  }
  return {
    lists: Object.fromEntries(docs.map(d => [d.region, seated(d.entries).map(e => ({ position: e.position, tmdbId: e.tmdbId, title: e.title, coverImage: e.coverImage }))])),
    shown: !!own?.shown, people: own?.people || {}, bench: own?.bench || {}, history: own?.history || {},
  }
}

/** Only who is in them: { person: list }, for the marks on other pages. */
export async function legendIds(userId) {
  const [docs, own] = await Promise.all([docsOf(userId), Legends.findOne({ userId }, { bench: 1 }).lean()])
  return Object.fromEntries([
    ...Object.entries(own?.bench || {}).flatMap(([region, ids]) => ids.map(i => [i, { list: region }])),
    ...docs.flatMap(d => seated(d.entries).map(e => [e.tmdbId, { list: d.region, position: e.position }])),
  ])
}

const today = () => new Date().toISOString().slice(0, 10)

/** A list's past with how it stands on day `d` added. One day is one line: the last word counts. */
export function remember(past, ids, d = today()) {
  const before = past.filter(s => s.d < d)
  if (!before.length && !ids.length) return []
  return (before.at(-1)?.ids.join() === ids.join() ? before : [...before, { d, ids }]).slice(-MAX_DAYS)
}

/** After a list changed: writes down how it stands, and whoever has a seat now leaves the bench. */
export async function noteRanking(userId, region) {
  const [doc, own] = await Promise.all([Top10.findOne({ userId, region }).lean(), Legends.findOne({ userId }).lean()])
  if (!doc) return
  const here = seated(doc.entries)
  const ids = Array.from({ length: Math.max(0, ...here.map(e => e.position)) }, (_, i) => here.find(e => e.position === i + 1)?.tmdbId ?? null)
  const people = Object.fromEntries(here.flatMap(e => [[`people.${e.tmdbId}.name`, e.title], [`people.${e.tmdbId}.photo`, e.coverImage]]))
  const bench = (own?.bench?.[region] || []).filter(i => !ids.includes(i))
  await Legends.updateOne({ userId }, { $set: { ...people, [`bench.${region}`]: bench, [`history.${region}`]: remember(own?.history?.[region] || [], ids) } }, { upsert: true })
}

const slot = (userId, region, position, was, e) => setSlot(Top10, { userId, region }, 'tmdbId', position, was, { tmdbId: null, title: '', coverImage: '', year: null, type: '', ...e })
const onBench = async (userId, region, i, set = {}) => {
  const own = await Legends.findOne({ userId }, { bench: 1 }).lean()
  const bench = [...(own?.bench?.[region] || []).filter(x => x !== i), i]
  if (bench.length > MAX_BENCH) throw new HttpError(400, `The bench holds ${MAX_BENCH} people. Remove someone first.`)
  await Legends.updateOne({ userId }, { $set: { ...set, [`bench.${region}`]: bench } }, { upsert: true })
}

/** One change from the page. → the seat someone got (null: the bench), when that was asked. */
export async function changeLegends(userId, body) {
  if (body.do === 'show') { await Legends.updateOne({ userId }, { $set: { shown: body.on } }, { upsert: true }); return undefined }
  if (body.do === 'person') {
    const { set, id: who } = body
    if (Object.keys(set).length) await Legends.updateOne({ userId }, { $set: Object.fromEntries(Object.entries(set).map(([k, v]) => [`people.${who}.${k}`, v])) }, { upsert: true })
    if (set.photo !== undefined) {
      await Top10.updateMany({ userId, region: { $in: LEGEND_LISTS }, 'entries.tmdbId': who }, { $set: { 'entries.$[seat].coverImage': set.photo } }, { arrayFilters: [{ 'seat.tmdbId': who }] })
    }
    return undefined
  }
  const { list: region, id: who } = body
  const read = async () => (await Top10.findOne({ userId, region }).lean())?.entries || (await getLegends(userId), blank)
  if (body.do === 'seat') {
    for (let tries = 0; tries < 4; tries++) {
      const entries = await read(), has = entries.find(e => e.tmdbId === who)
      if (has) return has.position
      const free = entries.filter(e => !e.tmdbId).sort((a, b) => a.position - b.position)[0]
      if (!free) break
      const { status } = await slot(userId, region, free.position, '', { tmdbId: who, title: body.name, coverImage: body.photo })
      if (status === 200) { await noteRanking(userId, region); return free.position }
    }
    await onBench(userId, region, who, { [`people.${who}.name`]: body.name, [`people.${who}.photo`]: body.photo })
    return null
  }
  if (body.do === 'bench') {
    const at = (await read()).find(e => e.tmdbId === who)
    if (!at) return undefined
    await onBench(userId, region, who)
    await slot(userId, region, at.position, String(who), {})
    await noteRanking(userId, region)
    return undefined
  }
  await Legends.updateOne({ userId }, { $pull: { [`bench.${region}`]: who } })
  return undefined
}

// ── Your own pictures ───────────────────────────────────────────────────────
const typeOf = b => (b.subarray(0, 4).toString('latin1') === 'RIFF' && b.subarray(8, 12).toString('latin1') === 'WEBP' ? 'image/webp'
  : b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff ? 'image/jpeg' : null)

/** Keeps an uploaded picture (base64) and resolves its address. */
export async function savePhoto(userId, base64) {
  const data = Buffer.from(base64, 'base64'), type = typeOf(data)
  if (!type) throw new HttpError(400, 'That file isn’t a picture we can keep.')
  if (data.length > MAX_PHOTO_BYTES) throw new HttpError(400, 'That picture is too big.')
  const own = randomBytes(16).toString('hex')
  await LegendPhoto.create({ userId, key: own, type, data })
  // Replaced ones stay for Undo and older backups, until there are too many
  const extra = await LegendPhoto.countDocuments({ userId }) - MAX_PHOTOS
  if (extra > 0) {
    const used = Object.values((await Legends.findOne({ userId }, { people: 1 }).lean())?.people || {}).map(p => p?.photo?.split('id=')[1]).filter(Boolean)
    const old = await LegendPhoto.find({ userId, key: { $nin: [...used, own] } }, { _id: 1 }).sort({ at: 1 }).limit(extra).lean()
    await LegendPhoto.deleteMany({ _id: { $in: old.map(o => o._id) } })
  }
  return PHOTO_URL + own
}
export const findPhoto = k => (/^[a-f\d]{32}$/.test(String(k)) ? LegendPhoto.findOne({ key: k }).lean() : null)

// ── Backups ─────────────────────────────────────────────────────────────────
/** What goes in a backup file beside the lists themselves, or undefined. */
export async function legendsForBackup(userId) {
  const own = await Legends.findOne({ userId }).lean()
  return own ? { shown: own.shown, people: own.people, bench: own.bench, history: own.history } : undefined
}

/** Puts them back. Without `replace` only what isn't there now is added; `lists`: the lists that came back. */
export async function restoreLegends(userId, legends, { replace, lists }, opt) {
  if (replace) { await Legends.replaceOne({ userId }, { userId, ...legends }, { ...opt, upsert: true }); return }
  const own = await Legends.findOne({ userId }, null, opt).lean()
  const docs = await Top10.find({ userId, region: { $in: LEGEND_LISTS } }, null, opt).lean()
  const bench = Object.fromEntries(LEGEND_LISTS.map(r => {
    const at = seated(docs.find(d => d.region === r)?.entries).map(e => e.tmdbId)
    return [r, [...new Set([...(own?.bench?.[r] || []), ...(legends.bench[r] || []).filter(i => !at.includes(i))])].slice(0, MAX_BENCH)]
  }))
  const history = { ...own?.history, ...Object.fromEntries(lists.filter(r => legends.history[r]).map(r => [r, legends.history[r]])) }
  await Legends.updateOne({ userId }, { $set: { people: { ...legends.people, ...own?.people }, bench, history }, $setOnInsert: { shown: legends.shown } }, { ...opt, upsert: true })
}

export const forgetLegends = userId => Promise.all([Legends.deleteMany({ userId }), LegendPhoto.deleteMany({ userId })])
