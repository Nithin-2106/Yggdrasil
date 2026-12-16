import mongoose from 'mongoose'

const MONGODB_URI = process.env.MONGODB_URI
if (!MONGODB_URI) throw new Error('MONGODB_URI not set')

interface MongooseCache {
  conn: typeof mongoose | null
  promise: Promise<typeof mongoose> | null
}

// eslint-disable-next-line no-var
declare global {
  var mongoose: MongooseCache | undefined
}

let cached = global.mongoose
if (!cached) cached = global.mongoose = { conn: null, promise: null }

export async function connectDB(): Promise<typeof mongoose> {
  if (cached!.conn) return cached!.conn
  if (!cached!.promise) {
    // Fail in a few seconds rather than Mongoose's default 30 when the
    // database can't be reached, so the page shows an error instead of hanging.
    cached!.promise = mongoose.connect(MONGODB_URI as string, { serverSelectionTimeoutMS: 6000 }).then(m => m)
  }
  try {
    cached!.conn = await cached!.promise
  } catch (err) {
    // Don't cache a failed connection — otherwise every later request on
    // this warm instance re-awaits the same rejected promise forever.
    cached!.promise = null
    throw err
  }
  return cached!.conn
}