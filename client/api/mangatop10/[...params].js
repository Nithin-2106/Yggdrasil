import MangaTop10 from '../_lib/models/MangaTop10.js'
import { requireAuth } from '../_lib/auth.js'
import { validateBody, ValidationError } from '../_lib/validate.js'
import { mangaSlotSchema, positionSchema, reorderSchema, reorderEntries } from '../_lib/schemas/top10.js'
import { withSentry } from '../_lib/sentry.js'

const emptySlots = () =>
  Array.from({ length: 10 }, (_, i) => ({
    position: i + 1, anilistId: null, title: '', coverImage: '', year: null, type: '', format: ''
  }))

async function handler(req, res) {
  const { user, error, status } = await requireAuth(req)
  if (error) return res.status(status).json({ message: error })

  const rawParams = req.query.params ?? req.query["...params"]

const params = Array.isArray(rawParams)
  ? rawParams
  : rawParams
    ? [rawParams]
    : []

const first = params[0];

const isList = first === "list";
const isReorder = first === "reorder";
const position = isList || isReorder ? null : (first ? parseInt(first) : null);

  // GET /api/mangatop10
  if (isList && req.method === "GET") {
    // Atomic get-or-create, so two first visits at once can't create two lists
    const doc = await MangaTop10.findOneAndUpdate(
      { userId: user._id },
      { $setOnInsert: { userId: user._id, entries: emptySlots() } },
      { upsert: true, returnDocument: 'after' }
    )
    return res.json(doc)
  }

  // PUT /api/mangatop10/reorder — body { order: [positions in their new order] }
  if (isReorder && req.method === 'PUT') {
    let order
    try {
      ;({ order } = validateBody(reorderSchema, req.body))
    } catch (err) {
      if (err instanceof ValidationError) return res.status(400).json({ message: err.message })
      throw err
    }
    const doc = await MangaTop10.findOne({ userId: user._id })
    if (!doc) return res.status(404).json({ message: 'List not found' })
    doc.entries = reorderEntries(doc.entries, order)
    await doc.save()
    return res.json(doc)
  }

  // PUT /api/mangatop10/[position]
  if (position && req.method === 'PUT') {
    try {
      const validPosition = validateBody(positionSchema, position)
      const data = validateBody(mangaSlotSchema, req.body)

      // One atomic write to just this slot, so two quick edits can't
      // overwrite each other (or fail on a version clash).
      const doc = await MangaTop10.findOneAndUpdate(
        { userId: user._id, 'entries.position': validPosition },
        { $set: { 'entries.$': { position: validPosition, ...data } } },
        { returnDocument: 'after', runValidators: true }
      )
      if (!doc) return res.status(404).json({ message: 'Slot not found' })
      return res.json(doc)
    } catch (err) {
      if (err instanceof ValidationError) return res.status(400).json({ message: err.message })
      throw err
    }
  }

  // DELETE /api/mangatop10/[position]
  if (position && req.method === 'DELETE') {
    let validPosition
    try {
      validPosition = validateBody(positionSchema, position)
    } catch (err) {
      if (err instanceof ValidationError) return res.status(400).json({ message: err.message })
      throw err
    }
    const doc = await MangaTop10.findOneAndUpdate(
      { userId: user._id, 'entries.position': validPosition },
      { $set: { 'entries.$': { position: validPosition, anilistId: null, title: '', coverImage: '', year: null, type: '', format: '' } } },
      { returnDocument: 'after' }
    )
    if (!doc) return res.status(404).json({ message: 'List not found' })
    return res.json(doc)
  }

  res.status(405).json({ message: 'Method not allowed' })
}
export default withSentry(handler)
