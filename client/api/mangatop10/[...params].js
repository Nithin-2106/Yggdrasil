import { connectDB } from '../_lib/mongodb.js'
import MangaTop10 from '../_lib/models/MangaTop10.js'
import { requireAuth } from '../_lib/auth.js'
import { validateBody, ValidationError } from '../_lib/validate.js'
import { mangaSlotSchema, positionSchema } from '../_lib/schemas/top10.js'
import { withSentry } from '../_lib/sentry.js'

const emptySlots = () =>
  Array.from({ length: 10 }, (_, i) => ({
    position: i + 1, anilistId: null, title: '', coverImage: '', year: null, type: '', format: ''
  }))

async function handler(req, res) {
  await connectDB()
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
const position = isList ? null : (first ? parseInt(first) : null);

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

  // PUT /api/mangatop10/[position]
  if (position && req.method === 'PUT') {
    try {
      const validPosition = validateBody(positionSchema, position)
      const data = validateBody(mangaSlotSchema, req.body)

      let doc = await MangaTop10.findOne({ userId: user._id })
      if (!doc) return res.status(404).json({ message: 'List not found' })
      const idx = doc.entries.findIndex(e => e.position === validPosition)
      if (idx === -1) return res.status(404).json({ message: 'Slot not found' })
      doc.entries[idx] = { position: validPosition, ...data }
      doc.markModified('entries')
      await doc.save()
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
    const doc = await MangaTop10.findOne({ userId: user._id })
    if (!doc) return res.status(404).json({ message: 'List not found' })
    const idx = doc.entries.findIndex(e => e.position === validPosition)
    if (idx !== -1) {
      doc.entries[idx] = { position: validPosition, anilistId: null, title: '', coverImage: '', year: null, type: '', format: '' }
      doc.markModified('entries')
      await doc.save()
    }
    return res.json(doc)
  }

  res.status(405).json({ message: 'Method not allowed' })
}
export default withSentry(handler)
