import mongoose from 'mongoose'
import { requireAuth } from './auth.js'
import { MEDIA_MODELS, EXTERNAL_ID, hasTmdbKind, isMediaType, type MediaType } from './models/mediaModels.js'
import { validateBody, ValidationError } from './validate.js'
import { MEDIA_SCHEMAS, MEDIA_UPDATE_SCHEMAS } from './schemas/media.js'
import type { ApiRequest, ApiResponse } from './httpTypes.js'
import { changedAt, moveHistory, recordHistory } from './history.js'

// MongoDB's error for a unique-index clash (the same title added twice).
function isDuplicateKey(err: unknown): boolean {
  return typeof err === 'object' && err !== null && (err as { code?: number }).code === 11000
}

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
      // Optional ?anilistId= / ?tmdbId= narrows the list to that title, so an
      // Info page can check "is this in my list?" without downloading it all.
      const filter: Record<string, unknown> = { userId: user._id }
      const idField = EXTERNAL_ID[type as MediaType]
      const externalId = req.query[idField]
      if (typeof externalId === 'string' && externalId !== '') {
        const n = Number(externalId)
        if (!Number.isInteger(n)) return res.status(400).json({ message: `Invalid ${idField}` })
        filter[idField] = n
        // A film and a series can share a TMDB number.
        // (Dramas saved before films existed have no tmdbKind: they are series.)
        if (hasTmdbKind(type as MediaType)) filter.tmdbKind = req.query.tmdbKind === 'movie' ? 'movie' : { $in: ['tv', null] }
      }
      const items = await Model.find(filter).sort({ title: 1 })
      return res.json(items)
    }

    if (req.method === 'POST') {
      try {
        const data = validateBody(MEDIA_SCHEMAS[type as keyof typeof MEDIA_SCHEMAS], req.body)
        const idField = EXTERNAL_ID[type as MediaType]
        const externalId = (data as Record<string, unknown>)[idField]
        const wanted = (data as { tmdbKind?: string }).tmdbKind ?? 'tv'
        // Older dramas with no tmdbKind are series, so they count as 'tv' here
        const kind = hasTmdbKind(type as MediaType) ? { tmdbKind: wanted === 'tv' ? { $in: ['tv', null] } : wanted } : {}
        if (externalId != null && await Model.exists({ userId: user._id, [idField]: externalId, ...kind })) {
          return res.status(409).json({ message: 'This title is already in your list' })
        }
        // Undo sends the original added date; an add made offline, when it was made
        const restored = (data as { createdAt?: Date }).createdAt
        const at = changedAt(req.headers?.['x-changed-at'])
        const item = await Model.create({ ...data, createdAt: restored ?? new Date(at), userId: user._id })
        // Deleting a title keeps its history, which follows it to its new id.
        // Putting a title back isn't new watching.
        await moveHistory(type as MediaType, [item.toObject()])
        if (!restored) await recordHistory(type as MediaType, null, item.toObject(), at)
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
        // The entry as it was, so the history log can record what changed. If
        // another change got in between, look again: both logged from the same
        // start would count its episodes twice.
        let before, item
        for (let tries = 0; !item && tries < 4; tries++) {
          before = await Model.findOne({ _id: id, userId: user._id }).lean()
          if (!before) return res.status(404).json({ message: 'Not found' })
          const unchanged = tries < 3 ? { updatedAt: (before as { updatedAt?: Date }).updatedAt ?? null } : {}
          item = await Model.findOneAndUpdate(
            { _id: id, userId: user._id, ...unchanged },
            data,
            { returnDocument: 'after', runValidators: true }
          )
        }
        if (!item) return res.status(404).json({ message: 'Not found' })
        await recordHistory(type as MediaType, before as never, item.toObject(), changedAt(req.headers?.['x-changed-at']))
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