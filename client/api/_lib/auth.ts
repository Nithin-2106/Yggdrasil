import jwt from 'jsonwebtoken'
import { connectDB } from './mongodb.js'
import User, { IUser } from './models/User.js'
import type { ApiRequest } from './httpTypes.js'

interface AuthSuccess {
  user: IUser
  // When the presented token was issued (seconds since epoch).
  issuedAt: number
  error?: undefined
  status?: undefined
}

interface AuthFailure {
  user?: undefined
  error: string
  status: number
}

export async function requireAuth(req: ApiRequest): Promise<AuthSuccess | AuthFailure> {
  const authHeader = req.headers['authorization']
  if (typeof authHeader !== 'string' || !authHeader.startsWith('Bearer '))
    return { error: 'Not authenticated', status: 401 }
  const token = authHeader.split(' ')[1]
  let decoded: { id: string; tv?: number; iat?: number }
  try {
    decoded = jwt.verify(token, process.env.JWT_SECRET as string) as { id: string; tv?: number; iat?: number }
  } catch {
    return { error: 'Invalid or expired token', status: 401 }
  }
  // Only a bad token means "signed out". A database that is slow or down is a
  // temporary server problem (503), so the app keeps the user signed in.
  let user: IUser | null
  try {
    await connectDB()
    user = await User.findById(decoded.id).select('-password')
  } catch {
    return { error: 'The server is having trouble right now. Please try again.', status: 503 }
  }
  if (!user) return { error: 'User not found', status: 401 }
  // Tokens issued before the last "sign out everywhere" are rejected.
  if ((decoded.tv ?? 0) !== (user.tokenVersion ?? 0))
    return { error: 'Signed out', status: 401 }
  return { user, issuedAt: decoded.iat ?? 0 }
}