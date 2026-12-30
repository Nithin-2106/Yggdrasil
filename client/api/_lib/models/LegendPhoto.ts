import mongoose, { Document, Model, Types } from 'mongoose'

// A picture someone uploaded for a person in their Legends. An <img> can't send
// a sign-in, so it is fetched by `key`, which can't be guessed.
interface ILegendPhoto extends Document {
  userId: Types.ObjectId
  key: string
  type: string
  data: Buffer
  at: Date
}

const legendPhotoSchema = new mongoose.Schema<ILegendPhoto>({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  key:    { type: String, required: true, unique: true },
  type:   { type: String, required: true },
  data:   { type: Buffer, required: true },
  at:     { type: Date, default: Date.now },
}, { versionKey: false })

legendPhotoSchema.index({ userId: 1, at: 1 })

export default (mongoose.models.LegendPhoto as Model<ILegendPhoto>) || mongoose.model<ILegendPhoto>('LegendPhoto', legendPhotoSchema)
