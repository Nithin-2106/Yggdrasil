// A film or series kept in Helheim: made like Jotunheim's entries, but on its
// own, so no history, summary, export or backup reads it.
import mongoose, { Model } from 'mongoose'
import { tmdbEntrySchema, type ITmdbEntry } from './tmdbEntry.js'

export default (mongoose.models.HelTitle as Model<ITmdbEntry>)
  || mongoose.model('HelTitle', tmdbEntrySchema()) as unknown as Model<ITmdbEntry>
