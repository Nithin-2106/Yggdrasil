import { z } from 'zod'

export const registerSchema = z.object({
  // Letters (any language), numbers, spaces, dots, dashes and underscores —
  // no emoji or invisible characters that make names look alike.
  username: z.string().trim().min(1, 'Username is required').max(30, 'Username must be at most 30 characters')
    .regex(/^[\p{L}\p{N}](?:[\p{L}\p{N} ._-]*[\p{L}\p{N}])?$/u, 'Username can use letters, numbers, spaces, dots, dashes and underscores'),
  email: z.string().trim().min(1, 'Email is required').max(254).email('Must be a valid email address'),
  // bcrypt only uses the first 72 bytes of a password
  password: z.string().min(8, 'Password must be at least 8 characters').max(72, 'Password must be at most 72 characters'),
  profileImage: z
    .string()
    .trim()
    .max(2048)
    .refine(v => v === '' || /^https:\/\/\S+$/i.test(v), 'Profile image must be an https:// URL')
    .optional()
    .default(''),
})

export const loginSchema = z.object({
  email: z.string().trim().min(1, 'Email is required').email('Must be a valid email address'),
  password: z.string().min(1, 'Password is required').max(72, 'Password must be at most 72 characters'),
})
const emailField = z.string().trim().min(1, 'Email is required').max(254).email('Must be a valid email address')
const codeField = z.string().trim().regex(/^\d{6}$/, 'Enter the 6-digit code from the email')
const newPassword = z.string().min(8, 'Password must be at least 8 characters').max(72, 'Password must be at most 72 characters')

// `token` is the secret the register reply gave the browser that started the sign-up.
const signupToken = z.string().min(20).max(100)
export const verifyEmailSchema = z.object({ email: emailField, code: codeField, token: signupToken })

export const resendSchema = z.object({ email: emailField, purpose: z.enum(['signup', 'reset']), token: signupToken.optional() })

export const forgotSchema = z.object({ email: emailField })

export const resetSchema = z.object({ email: emailField, code: codeField, password: newPassword })

// The ID token Google's sign-in button hands the page.
export const googleSchema = z.object({ credential: z.string().min(20).max(4096) })
