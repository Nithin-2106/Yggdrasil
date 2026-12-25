import mongoose, { Document, Model, Types } from 'mongoose'

// A saved copy of everything in an account (see ../backup.js): made each
// month, when asked for, and just before going back to an older copy.
export interface IBackup extends Document {
  userId: Types.ObjectId
  at: Date
  kind: 'monthly' | 'manual' | 'before'
  counts: Record<string, number>
  // The backup file, gzipped
  data: Buffer
}

const backupSchema = new mongoose.Schema<IBackup>({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  at:     { type: Date, default: Date.now },
  kind:   { type: String, enum: ['monthly', 'manual', 'before'], required: true },
  counts: { type: mongoose.Schema.Types.Mixed, default: () => ({}) },
  data:   { type: Buffer, required: true },
}, { versionKey: false })

backupSchema.index({ userId: 1, at: -1 })

export default (mongoose.models.Backup as Model<IBackup>) || mongoose.model<IBackup>('Backup', backupSchema)
