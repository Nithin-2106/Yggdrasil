import mongoose, { Document, Model, Types } from 'mongoose'

// Midgard keeps a Top 10 per region, Jotunheim one for series and one for
// movies, and Legends one of people per region and gender (actresses: f)
const REGIONS = [
  'Korean', 'Chinese', 'Japanese', 'Series', 'Movies',
  'Korean-f', 'Korean-m', 'Chinese-f', 'Chinese-m', 'Japanese-f', 'Japanese-m', 'English-f', 'English-m',
] as const
type Top10Region = typeof REGIONS[number]

interface ITop10Entry {
  position: number
  tmdbId: number | null
  tmdbKind?: 'tv' | 'movie'
  title: string
  coverImage: string
  year: number | null
  type: string
}

interface ITop10 extends Document {
  region: Top10Region
  entries: ITop10Entry[]
  userId: Types.ObjectId
}

const top10EntrySchema = new mongoose.Schema<ITop10Entry>({
  position:   { type: Number, required: true },
  tmdbId:     { type: Number, default: null },
  tmdbKind:   { type: String, enum: ['tv', 'movie'] },
  title:      { type: String, default: '' },
  coverImage: { type: String, default: '' },
  year:       { type: Number, default: null },
  type:       { type: String, default: '' },
}, { _id: false })

const top10Schema = new mongoose.Schema<ITop10>({
  region:  { type: String, enum: REGIONS, required: true },
  entries: [top10EntrySchema],
  userId:  { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
}, { timestamps: true })

top10Schema.index({ userId: 1, region: 1 }, { unique: true })

export default (mongoose.models.Top10 as Model<ITop10>) || mongoose.model<ITop10>('Top10', top10Schema)