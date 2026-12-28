import mongoose, { Document, Model } from 'mongoose'

// One line in a user's watch/read history: an entry was added, its progress
// moved, its status changed or it was rated. Written by the server whenever
// a list entry changes, so every client (and the offline outbox) feeds it.
interface IHistoryEvent extends Document {
  userId: mongoose.Types.ObjectId
  realm: 'anime' | 'manga' | 'drama' | 'screen'
  entryId: mongoose.Types.ObjectId
  externalId: number | null
  tmdbKind?: 'tv' | 'movie'
  // An anime film (TMDB's films say so in tmdbKind)
  film?: boolean
  // Marked Completed with a finish date from days before: not finished that day
  past?: boolean
  title: string
  coverImage: string
  kind: 'added' | 'progress' | 'status' | 'rating'
  // progress: from → to (episodes or chapters); status: previous → new;
  // rating: previous → new
  from: number | string | null
  to: number | string | null
  status: string
  at: Date
}

const historySchema = new mongoose.Schema<IHistoryEvent>({
  userId:     { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  realm:      { type: String, enum: ['anime', 'manga', 'drama', 'screen'], required: true },
  entryId:    { type: mongoose.Schema.Types.ObjectId, required: true },
  externalId: { type: Number, default: null },
  tmdbKind:   { type: String, enum: ['tv', 'movie'] },
  film:       { type: Boolean },
  past:       { type: Boolean },
  title:      { type: String, required: true },
  coverImage: { type: String, default: '' },
  kind:       { type: String, enum: ['added', 'progress', 'status', 'rating'], required: true },
  from:       { type: mongoose.Schema.Types.Mixed, default: null },
  to:         { type: mongoose.Schema.Types.Mixed, default: null },
  status:     { type: String, default: '' },
  at:         { type: Date, default: Date.now },
}, { versionKey: false })

historySchema.index({ userId: 1, at: -1 })
historySchema.index({ userId: 1, entryId: 1, at: -1 })
// A title put back, or restored from a copy, looks its lines up by number
historySchema.index({ userId: 1, realm: 1, externalId: 1 })

export default (mongoose.models.HistoryEvent as Model<IHistoryEvent>)
  || mongoose.model<IHistoryEvent>('HistoryEvent', historySchema)
