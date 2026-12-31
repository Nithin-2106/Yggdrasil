import mongoose, { Document, Model, Types } from 'mongoose'

// What /legends keeps beside its eight Top 10s of people (those are Top10
// documents, see ../legends.js). Everything is keyed by TMDB person number or
// by list ("Korean-f").
interface ILegends extends Document {
  userId: Types.ObjectId
  // Whether the lists show on the public profile
  shown: boolean
  // { name, photo, title, note, best, hidden } per person
  people: Record<string, unknown>
  // The people of each list who wait for a seat
  bench: Record<string, number[]>
  // Each list as it stood after every day it changed, oldest first: { d, ids }
  history: Record<string, { d: string; ids: (number | null)[] }[]>
  // Counts the writes of `history`, so that none is written over
  rev?: number
}

const mixed = { type: mongoose.Schema.Types.Mixed, default: () => ({}) }

const legendsSchema = new mongoose.Schema<ILegends>({
  userId:  { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
  shown:   { type: Boolean, default: false },
  people:  mixed,
  bench:   mixed,
  history: mixed,
  rev:     { type: Number },
}, { timestamps: true, minimize: false })

export default (mongoose.models.Legends as Model<ILegends>) || mongoose.model<ILegends>('Legends', legendsSchema)
