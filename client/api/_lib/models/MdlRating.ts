import mongoose, { Document, Model, Types } from 'mongoose'

// A rating someone read on MyDramaList and typed in on a title's page
interface IMdlRating extends Document {
  userId: Types.ObjectId
  title: string // "tv:94796"
  score: number
  votes: number // 0: not given
}

const mdlRatingSchema = new mongoose.Schema<IMdlRating>({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  title:  { type: String, required: true },
  score:  { type: Number, required: true },
  votes:  { type: Number, default: 0 },
}, { versionKey: false })

mdlRatingSchema.index({ userId: 1, title: 1 }, { unique: true })

export default (mongoose.models.MdlRating as Model<IMdlRating>) || mongoose.model<IMdlRating>('MdlRating', mdlRatingSchema)
