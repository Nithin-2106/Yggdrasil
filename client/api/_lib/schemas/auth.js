import { z } from 'zod'

export const registerSchema = z.object({
  username: z.string().trim().min(1, 'Username is required').max(30, 'Username must be at most 30 characters'),
  email: z.string().trim().min(1, 'Email is required').max(254).email('Must be a valid email address'),
  // bcrypt only uses the first 72 bytes of a password
  password: z.string().min(6, 'Password must be at least 6 characters').max(72, 'Password must be at most 72 characters'),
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