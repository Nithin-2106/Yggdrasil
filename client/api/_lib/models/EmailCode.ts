import mongoose, { Document, Model } from 'mongoose'

// A one-time code emailed to someone: to confirm the address before an
// account is created ('signup'), to reset a forgotten password ('reset'), or
// to confirm a new address for an existing account ('email-change', keyed by
// the new address), or to change the fifth door's word ('gate').
// Only a keyed hash of the code is stored. One live code per email and
// purpose; asking again replaces it.
interface IEmailCode extends Document {
  email: string
  purpose: 'signup' | 'reset' | 'email-change' | 'gate'
  codeHash: string
  // Sign-up details held until the email is confirmed (password already hashed).
  // secretHash ties a sign-up to the browser that started it.
  payload?: { username?: string; passwordHash?: string; userId?: string; secretHash?: string }
  attempts: number
  lastSentAt: Date
  expiresAt: Date
}

const emailCodeSchema = new mongoose.Schema<IEmailCode>({
  email:      { type: String, required: true, lowercase: true, trim: true },
  purpose:    { type: String, required: true, enum: ['signup', 'reset', 'email-change', 'gate'] },
  codeHash:   { type: String, required: true },
  payload:    {
    username:     String,
    passwordHash: String,
    userId:       String,
    secretHash:   String,
  },
  attempts:   { type: Number, default: 0 },
  lastSentAt: { type: Date, required: true },
  expiresAt:  { type: Date, required: true },
}, { timestamps: true })

emailCodeSchema.index({ email: 1, purpose: 1 }, { unique: true })
// Housekeeping only: expiry is checked explicitly when a code is used.
emailCodeSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 })

export default (mongoose.models.EmailCode as Model<IEmailCode>) ||
  mongoose.model<IEmailCode>('EmailCode', emailCodeSchema)
