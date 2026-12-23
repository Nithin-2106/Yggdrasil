import mongoose, { Model } from 'mongoose'
import { tmdbEntrySchema, type ITmdbEntry } from './tmdbEntry.js'

export interface IDrama extends ITmdbEntry {
  type: 'Kdrama' | 'Cdrama' | 'Jdrama'
}

const dramaSchema = tmdbEntrySchema({
  type: { type: String, enum: ['Kdrama', 'Cdrama', 'Jdrama'], required: true },
})

export default (mongoose.models.Drama as Model<IDrama>)
  || mongoose.model('Drama', dramaSchema) as unknown as Model<IDrama>
