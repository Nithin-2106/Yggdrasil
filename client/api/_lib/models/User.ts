import mongoose, { Document, Model } from 'mongoose'
import bcrypt from 'bcryptjs'

export interface IUser extends Document {
  username: string
  email: string
  // Empty for accounts that only sign in with Google.
  password?: string
  // Google's stable account id, once the account has signed in with Google.
  googleId?: string
  emailVerified: boolean
  // Shows a read-only profile (Top 10s and stats) at /u/<username>.
  isPublic: boolean
  // Bumped by "sign out everywhere" and by a password reset: tokens carrying
  // an older value stop working.
  tokenVersion: number
  // Saved filters shown as extra tabs in My List (see api/account smart-lists)
  smartLists: unknown
  // Whether each month's backup is emailed, and the last months ("2026-12")
  // a copy was saved and sent (see ../backup.js)
  emailBackups: boolean
  backupMonth?: string
  backupEmailMonth?: string
  // The fifth door's own word, hashed, and a number that goes up when it is
  // changed (see ../gate.js). Only read where it is asked for.
  gateHash?: string
  gateVersion: number
  comparePassword(candidate: string): Promise<boolean>
}

const userSchema = new mongoose.Schema<IUser>({
  username:      { type: String, required: true, unique: true, trim: true },
  email:         { type: String, required: true, unique: true, lowercase: true, trim: true },
  password:      { type: String, minlength: 6 },
  googleId:      { type: String, unique: true, sparse: true },
  emailVerified: { type: Boolean, default: false },
  isPublic:      { type: Boolean, default: false },
  tokenVersion:  { type: Number, default: 0 },
  smartLists:    { type: mongoose.Schema.Types.Mixed, default: () => [] },
  emailBackups:  { type: Boolean, default: false },
  backupMonth:   { type: String },
  backupEmailMonth: { type: String },
  gateHash:      { type: String, select: false },
  gateVersion:   { type: Number, default: 0 },
}, { timestamps: true })

// Hashes a newly set password. A sign-up confirmed by email arrives with the
// password already hashed (it waited, hashed, for the code), and says so in
// $locals so it isn't hashed twice.
userSchema.pre('save', async function (this: IUser) {
  if (!this.isModified('password') || !this.password) return
  if (this.$locals.passwordHashed) return
  this.password = await bcrypt.hash(this.password, 12)
})

userSchema.methods.comparePassword = async function (this: IUser, candidate: string) {
  if (!this.password) return false
  return bcrypt.compare(candidate, this.password)
}

export default (mongoose.models.User as Model<IUser>) || mongoose.model<IUser>('User', userSchema)
