import mongoose, { Document, Model } from 'mongoose'

// What IMDb and Rotten Tomatoes say of a title, kept so that one lookup serves
// everyone for a few days (see ../ratings.js). Nobody's own.
interface ITitleRating extends Document<string> {
  _id: string // "tv:94796", or "anime:16498" by AniList's number
  imdbId: string | null
  imdb: { score: number; votes: number } | null
  rt: number | null
  at: Date
}

const titleRatingSchema = new mongoose.Schema<ITitleRating>({
  _id:    { type: String },
  imdbId: { type: String, default: null },
  imdb:   { type: mongoose.Schema.Types.Mixed, default: null },
  rt:     { type: Number, default: null },
  at:     { type: Date, required: true },
}, { versionKey: false })

export default (mongoose.models.TitleRating as Model<ITitleRating>) || mongoose.model<ITitleRating>('TitleRating', titleRatingSchema)
