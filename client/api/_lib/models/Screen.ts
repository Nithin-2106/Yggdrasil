// Jotunheim's entries: English series and movies
import mongoose, { Model } from 'mongoose'
import { tmdbEntrySchema, type ITmdbEntry } from './tmdbEntry.js'

export type IScreen = ITmdbEntry

export default (mongoose.models.Screen as Model<IScreen>)
  || mongoose.model('Screen', tmdbEntrySchema()) as unknown as Model<IScreen>
