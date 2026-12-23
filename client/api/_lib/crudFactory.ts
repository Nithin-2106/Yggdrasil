import mongoose from 'mongoose'
import { requireAuth } from './auth.js'
import { MEDIA_MODELS, isMediaType } from './models/mediaModels.js'
import { validateBody, ValidationError } from './validate.js'
import { MEDIA_SCHEMAS, MEDIA_UPDATE_SCHEMAS } from './schemas/media.js'
import type { ApiRequest, ApiResponse } from './httpTypes.js'
import { moveHistory, recordHistory } from './history.js'

// MongoDB's error for a unique-index clash (the same title added twice).
function isDuplicateKey(err: unknown): boolean {
  return typeof err === 'object' && err !== null && (err as { code?: number }).code === 11000
}

// The external API id each media type is keyed by.
const EXTERNAL_ID_FIELD = { anime: 'anilistId', manga: 'anilistId', drama: 'tmdbId' } as const

// Resolves the Mongoose model for the current request's `type` param.
// Writes a 404 and returns null if the type isn't recognized.
function resolveModel(req: ApiRequest, res: ApiResponse) {
  const { type } = req.query
  if (!isMediaType(type)) {
    res.status(404).json({ message: `Unknown media type: ${type}` })
    return null
  }
  return MEDIA_MODELS[type]
}

// Shared handler for GET (list) / POST (create) on /api/media/[type]
// Matches the exact behavior of the former anime/manga/drama index.js files:
// - list sorted by title ascending
// - create scoped to the authenticated user
export function createListHandler() {
  return async function handler(req: ApiRequest, res: ApiResponse) {
    // requireAuth connects to the database itself once the token checks out
    const { user, error, status } = await requireAuth(req)
    if (error) return res.status(status).json({ message: error })

    const { type } = req.query
    const Model = resolveModel(req, res)
    if (!Model) return

    if (req.method === 'GET') {
      // ?count=1 returns just how many entries there are (the Profile page's
      // realm gates), instead of the whole list.
      if (req.query.count === '1') {
        return res.json({ count: await Model.countDocuments({ userId: user._id }) })
      }
      // Optional ?anilistId= / ?tmdbId= narrows the list to that title, so an
      // Info page can check "is this in my list?" without downloading it all.
      const filter: Record<string, unknown> = { userId: user._id }
      const idField = EXTERNAL_ID_FIELD[type as keyof typeof EXTERNAL_ID_FIELD]
      const externalId = req.query[idField]
      if (typeof externalId === 'string' && externalId !== '') {
        const n = Number(externalId)
        if (!Number.isInteger(n)) return res.status(400).json({ message: `Invalid ${idField}` })
        filter[idField] = n
        // A film and a series can share a TMDB number.
        // (Dramas saved before films existed have no tmdbKind: they are series.)
        if (type === 'drama') filter.tmdbKind = req.query.tmdbKind === 'movie' ? 'movie' : { $in: ['tv', null] }
      }
      const items = await Model.find(filter).sort({ title: 1 })
      return res.json(items)
    }

    if (req.method === 'POST') {
      try {
        const data = validateBody(MEDIA_SCHEMAS[type as keyof typeof MEDIA_SCHEMAS], req.body)
        const idField = EXTERNAL_ID_FIELD[type as keyof typeof EXTERNAL_ID_FIELD]
        const externalId = (data as Record<string, unknown>)[idField]
        const wanted = (data as { tmdbKind?: string }).tmdbKind ?? 'tv'
        // Older dramas with no tmdbKind are series, so they count as 'tv' here
        const kind = type === 'drama' ? { tmdbKind: wanted === 'tv' ? { $in: ['tv', null] } : wanted } : {}
        if (externalId != null && await Model.exists({ userId: user._id, [idField]: externalId, ...kind })) {
          return res.status(409).json({ message: 'This title is already in your list' })
        }
        const item = await Model.create({ ...data, userId: user._id })
        // Undo after a delete sends the original added date: putting an entry
        // back isn't new watching. Its history was never removed, so it only
        // has to follow the entry to its new id.
        if (!(data as { createdAt?: Date }).createdAt) await recordHistory(type as 'anime', null, item.toObject())
        else await moveHistory(type as 'anime', item.toObject())
        return res.status(201).json(item)
      } catch (err) {
        if (err instanceof ValidationError) return res.status(400).json({ message: err.message })
        if (isDuplicateKey(err)) return res.status(409).json({ message: 'This title is already in your list' })
        throw err
      }
    }

    res.status(405).json({ message: 'Method not allowed' })
  }
}

// Shared handler for GET (single) / PUT (update) / DELETE on /api/media/[type]/[id]
// Matches the exact behavior of the former anime/manga/drama [id].js files.
export function createItemHandler() {
  return async function handler(req: ApiRequest, res: ApiResponse) {
    // requireAuth connects to the database itself once the token checks out
    const { user, error, status } = await requireAuth(req)
    if (error) return res.status(status).json({ message: error })

    const { type } = req.query
    const Model = resolveModel(req, res)
    if (!Model) return

    const { id } = req.query
    // A malformed id would otherwise throw a CastError and surface as a 500.
    if (typeof id !== 'string' || !mongoose.isValidObjectId(id))
      return res.status(404).json({ message: 'Not found' })

    if (req.method === 'GET') {
      const item = await Model.findOne({ _id: id, userId: user._id })
      if (!item) return res.status(404).json({ message: 'Not found' })
      return res.json(item)
    }

    if (req.method === 'PUT') {
      try {
        const data = validateBody(MEDIA_UPDATE_SCHEMAS[type as keyof typeof MEDIA_UPDATE_SCHEMAS], req.body)
        // The entry as it was, so the history log can record what changed
        const before = await Model.findOne({ _id: id, userId: user._id }).lean()
        if (!before) return res.status(404).json({ message: 'Not found' })
        const item = await Model.findOneAndUpdate(
          { _id: id, userId: user._id },
          data,
          { returnDocument: 'after', runValidators: true }
        )
        if (!item) return res.status(404).json({ message: 'Not found' })
        await recordHistory(type as 'anime', before as never, item.toObject())
        return res.json(item)
      } catch (err) {
        if (err instanceof ValidationError) return res.status(400).json({ message: err.message })
        if (isDuplicateKey(err)) return res.status(409).json({ message: 'This title is already in your list' })
        throw err
      }
    }

    if (req.method === 'DELETE') {
      const item = await Model.findOneAndDelete({ _id: id, userId: user._id })
      if (!item) return res.status(404).json({ message: 'Not found' })
      return res.json({ message: 'Deleted successfully' })
    }

    res.status(405).json({ message: 'Method not allowed' })
  }
}