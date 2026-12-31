// Helheim's own list and Top 10. Every request needs the login and the key the
// fifth door gives out (../_lib/gate.js, the X-Gate header).
//   GET, POST         /api/hel/list            the list (?tmdbId=&tmdbKind= narrows); add a title
//   GET, PUT, DELETE  /api/hel/<entry id>      one entry
//   GET               /api/hel/top10
//   PUT, DELETE       /api/hel/top10-<1…10>    a place (?was= what was seen in it)
//   PUT               /api/hel/top10-reorder
import mongoose from 'mongoose'
import { z } from 'zod'
import { requireAuth } from '../_lib/auth.js'
import { HttpError } from '../_lib/codes.js'
import { requireKey } from '../_lib/gate.js'
import HelTitle from '../_lib/models/HelTitle.js'
import HelTop10 from '../_lib/models/HelTop10.js'
import { MEDIA_SCHEMAS, MEDIA_UPDATE_SCHEMAS } from '../_lib/schemas/media.js'
import { positionSchema, reorderSchema, reorderTop10, setSlot, tmdbSlotSchema } from '../_lib/schemas/top10.js'
import { validateBody, ValidationError } from '../_lib/validate.js'
import { withSentry } from '../_lib/sentry.js'

const EMPTY = { tmdbId: null, title: '', coverImage: '', year: null, type: '' }
const answer = (status, body) => ({ status, body })
const HAVE = answer(409, { message: 'This title is already in your list' }), NOT_FOUND = answer(404, { message: 'Not found' })
const WRONG = answer(405, { message: 'Method not allowed' })
// A title without its number would be a title from nowhere
const newTitle = MEDIA_SCHEMAS.screen.extend({ tmdbId: z.number().int().positive() })
// (what a title is never changes)
const change = MEDIA_UPDATE_SCHEMAS.screen.omit({ tmdbId: true, tmdbKind: true })

async function list(req, userId) {
  if (req.method === 'GET') {
    const { tmdbId, tmdbKind } = req.query
    if (tmdbId !== undefined && !/^\d{1,15}$/.test(tmdbId)) return answer(400, { message: 'Invalid tmdbId' })
    return answer(200, await HelTitle.find({ userId, ...(tmdbId && { tmdbId: Number(tmdbId), tmdbKind: tmdbKind === 'movie' ? 'movie' : 'tv' }) }).sort({ title: 1 }))
  }
  if (req.method !== 'POST') return WRONG
  const { createdAt, ...data } = validateBody(newTitle, req.body)
  try {
    return answer(201, await HelTitle.create({ ...data, ...(createdAt && { createdAt }), userId }))
  } catch (err) {
    if (err?.code === 11000) return HAVE
    throw err
  }
}

async function one(req, userId, _id) {
  const where = { _id, userId }
  let doc
  if (req.method === 'GET') doc = await HelTitle.findOne(where)
  else if (req.method === 'PUT') doc = await HelTitle.findOneAndUpdate(where, { $set: validateBody(change, req.body) }, { returnDocument: 'after', runValidators: true })
  else if (req.method === 'DELETE') doc = await HelTitle.findOneAndDelete(where) && { message: 'Deleted successfully' }
  else return WRONG
  return doc ? answer(200, doc) : NOT_FOUND
}

async function top10(req, userId, place) {
  const where = { userId }
  if (!place) {
    if (req.method !== 'GET') return WRONG
    // In one step, so two first visits at once can't make two lists
    return answer(200, await HelTop10.findOneAndUpdate(where,
      { $setOnInsert: { userId, entries: Array.from({ length: 10 }, (_, i) => ({ position: i + 1, ...EMPTY })) } },
      { upsert: true, returnDocument: 'after' }))
  }
  if (place === 'reorder') return req.method === 'PUT' ? reorderTop10(HelTop10, where, 'tmdbId', validateBody(reorderSchema, req.body)) : WRONG
  if (req.method !== 'PUT' && req.method !== 'DELETE') return WRONG
  const position = validateBody(positionSchema, Number(place))
  return setSlot(HelTop10, where, 'tmdbId', position, req.query.was, req.method === 'PUT' ? validateBody(tmdbSlotSchema, req.body) : EMPTY)
}

async function handler(req, res) {
  const { user, error, status } = await requireAuth(req)
  if (error) return res.status(status).json({ message: error })
  // Nothing of it stays in the browser's cache
  res.setHeader('Cache-Control', 'no-store')
  try {
    await requireKey(req, user._id)
    const what = String(req.query.what || ''), place = /^top10(?:-(\d+|reorder))?$/.exec(what)
    const { status: code, body } = what === 'list' ? await list(req, user._id)
      : place ? await top10(req, user._id, place[1])
      : mongoose.isObjectIdOrHexString(what) ? await one(req, user._id, what)
      : NOT_FOUND
    return res.status(code).json(body)
  } catch (err) {
    if (err instanceof ValidationError) return res.status(400).json({ message: err.message })
    if (err instanceof HttpError) return res.status(err.status).json({ message: err.message })
    throw err
  }
}
export default withSentry(handler)
