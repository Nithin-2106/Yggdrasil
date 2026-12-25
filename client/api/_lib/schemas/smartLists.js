import { z } from 'zod'
import { MEDIA_TYPES } from '../models/mediaModels.js'

export const MAX_SMART_LISTS = 30

// Saved filters ("smart lists") for My List. Validated here so the stored
// shape is always what the realms expect.
const num = (min, max) => z.number().min(min).max(max).nullable().optional()
export const smartListSchema = z.object({
  id: z.string().trim().min(1).max(40),
  realm: z.enum(MEDIA_TYPES),
  name: z.string().trim().min(1, 'Give the list a name').max(40, 'Names can be at most 40 characters'),
  rules: z.object({
    statuses: z.array(z.string().trim().min(1).max(30)).max(5).optional().default([]),
    tags: z.array(z.string().trim().min(1).max(50)).max(15).optional().default([]),
    tagMode: z.enum(['any', 'all']).optional().default('any'),
    genres: z.array(z.string().trim().min(1).max(50)).max(15).optional().default([]),
    formats: z.array(z.string().trim().min(1).max(30)).max(10).optional().default([]),
    minRating: num(0, 10),
    maxRating: num(0, 10),
    unrated: z.boolean().optional().default(false),
    yearFrom: num(1000, 3000),
    yearTo: num(1000, 3000),
    minLength: num(0, 100000),
    maxLength: num(0, 100000),
    unfinished: z.boolean().optional().default(false),
    addedWithinDays: num(1, 3650),
  }).strip().superRefine((r, ctx) => {
    const backwards = (lo, hi) => lo != null && hi != null && lo > hi
    if (backwards(r.minRating, r.maxRating)) ctx.addIssue({ code: 'custom', message: 'The lowest rating is above the highest' })
    if (backwards(r.yearFrom, r.yearTo)) ctx.addIssue({ code: 'custom', message: 'The start year is after the end year' })
    if (backwards(r.minLength, r.maxLength)) ctx.addIssue({ code: 'custom', message: 'The shortest length is above the longest' })
  }),
  sort: z.string().max(80).optional().default(''),
}).strip()
