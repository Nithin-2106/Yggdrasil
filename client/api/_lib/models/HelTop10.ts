// Helheim's Top 10: one list for films and series
import mongoose from 'mongoose'

const entry = new mongoose.Schema({
  position:   { type: Number, required: true },
  tmdbId:     { type: Number, default: null },
  tmdbKind:   { type: String, enum: ['tv', 'movie'] },
  title:      { type: String, default: '' },
  coverImage: { type: String, default: '' },
  year:       { type: Number, default: null },
  type:       { type: String, default: '' },
}, { _id: false })

const schema = new mongoose.Schema({
  userId:  { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  entries: [entry],
}, { timestamps: true })
schema.index({ userId: 1 }, { unique: true })

export default mongoose.models.HelTop10 || mongoose.model('HelTop10', schema)
