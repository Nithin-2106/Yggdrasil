// What a list entry of a realm that TMDB fills is made of. Midgard's (Drama)
// adds its origin; Jotunheim's (Screen) is exactly this.
import mongoose, { Document, Types } from 'mongoose'
import type { IPlatform } from './Anime.js'

type EntryStatus = 'Watching' | 'Completed' | 'Dropped' | 'Plan to Watch' | 'On Hold' | 'Undecided' | 'Not Interested'
type EntryFormat = 'Series' | 'Movie' | 'Special'

export interface ITmdbEntry extends Document {
  title: string
  tmdbId: number | null
  // TMDB keeps films and series in separate id ranges.
  tmdbKind: 'tv' | 'movie'
  // Which season you're on, for shows with several (episodes count within it).
  season: { current: number | null; total: number | null }
  coverImage: string
  status: EntryStatus
  format: EntryFormat
  rating: number | null
  episodes: { current: number; total: number | null }
  year: number | null
  genres: string[]
  review: string
  rewatchCount: number
  dateStarted: Date | null
  dateCompleted: Date | null
  platforms: IPlatform[]
  customTags: string[]
  userId: Types.ObjectId
}

const platformSchema = new mongoose.Schema<IPlatform>({
  name: { type: String, required: true },
  url:  { type: String, default: '' }
}, { _id: false })

/** The Mongoose schema of such an entry, with a realm's own fields added. */
export function tmdbEntrySchema(own: Record<string, object> = {}) {
  const schema = new mongoose.Schema({
    title:        { type: String, required: true },
    tmdbId:       { type: Number, default: null },
    tmdbKind:     { type: String, enum: ['tv', 'movie'], default: 'tv' },
    season: {
      current:    { type: Number, default: null },
      total:      { type: Number, default: null }
    },
    coverImage:   { type: String, default: '' },
    status:       { type: String, enum: ['Watching', 'Completed', 'Dropped', 'Plan to Watch', 'On Hold', 'Undecided', 'Not Interested'], required: true },
    format:       { type: String, enum: ['Series', 'Movie', 'Special'], required: true },
    rating:       { type: Number, min: 1, max: 10, default: null },
    episodes: {
      current:    { type: Number, default: 0 },
      total:      { type: Number, default: null }
    },
    year:         { type: Number, default: null },
    genres:       [{ type: String }],
    review:       { type: String, default: '' },
    rewatchCount: { type: Number, default: 0 },
    dateStarted:  { type: Date, default: null },
    dateCompleted:{ type: Date, default: null },
    platforms:    [platformSchema],
    customTags:   [{ type: String }],
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    ...own,
  }, { timestamps: true })

  // Lists are always read per user, sorted by title.
  schema.index({ userId: 1, title: 1 })
  // One entry per title per user, enforced by the database: the API's
  // "already in your list" check alone could be beaten by a double tap or two
  // open tabs. Entries without an id (old data) are exempt.
  schema.index(
    { userId: 1, tmdbKind: 1, tmdbId: 1 },
    { unique: true, partialFilterExpression: { tmdbId: { $type: 'number' } }, name: 'user_tmdb_kind_unique' }
  )

  return schema
}
