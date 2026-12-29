import { z } from 'zod'

// Every media schema is built twice from the same field list:
//   - create (POST): missing optional fields get their defaults
//   - update (PUT):  every field is optional and NOTHING is defaulted, so a
//     partial update only touches the fields it actually sent. (Zod 4 applies
//     `.default()` even inside `.partial()`, which used to silently reset
//     review/genres/platforms/tags/etc. on every partial PUT.)
// Both strip unknown keys, so a body can never set userId/_id.
const restoredAt = z.unknown().optional().transform(v => {
  if (typeof v !== 'string' || v.length > 40) return undefined
  const t = Date.parse(v)
  return Number.isFinite(t) && t <= Date.now() ? new Date(t) : undefined
})

function buildFields(withDefaults) {
  const opt = (schema, def) => (withDefaults ? schema.optional().default(def) : schema.optional())

  const platformSchema = z.object({
    name: z.string().trim().min(1).max(100),
    url: opt(z.string().trim().max(2048), ''),
  })

  // A cleared "current" input arrives as null — store it as 0 rather than
  // rejecting the whole save.
  // Chapters may be halves (chapter 45.5 is common in manga); episodes may not.
  const progressSchema = (allowHalf = false) => z.object({
    current: opt(z.preprocess(
      v => (v === null ? 0 : v),
      allowHalf
        ? z.number({ error: 'Progress must be a number' }).nonnegative('Progress can’t be negative')
            .multipleOf(0.5, 'Progress must be a whole or half number, like 45 or 45.5')
        : z.number({ error: 'Progress must be a number' }).int('Progress must be a whole number').nonnegative('Progress can’t be negative'),
    ), 0),
    total: z.number().int().nonnegative().nullable().optional(),
  })

  // A date must be a real calendar date, or the save fails with a clear
  // message (an impossible date used to surface as "Internal server error").
  const dateField = z.string().max(40)
    .refine(v => v === '' || !Number.isNaN(Date.parse(v)), 'That date isn’t valid')
    .nullable().optional()

  // A typo such as 20245 used to be stored and froze Analytics' year chart.
  const maxYear = new Date().getFullYear() + 5

  const base = {
    title: z.string().trim().min(1, 'Title is required').max(500),
    coverImage: opt(z.string().trim().max(2048), ''),
    rating: z.number().min(1).max(10).nullable().optional(),
    year: z.number().int().min(1000, 'Year must be 1000 or later').max(maxYear, `Year must be ${maxYear} or earlier`).nullable().optional(),
    genres: opt(z.array(z.string().max(100)).max(50), []),
    review: opt(z.string().max(10000, 'Review must be at most 10,000 characters'), ''),
    dateStarted: dateField,
    dateCompleted: dateField,
    platforms: opt(z.array(platformSchema).max(20), []),
    customTags: opt(z.array(z.string().trim().max(50)).max(30), []),
    // Undo after a delete re-creates the entry with its original "added"
    // date (My List sorts by it). Create only, and only a real past date:
    // anything else is dropped and the entry counts as added now.
    ...(withDefaults ? { createdAt: restoredAt } : {}),
  }

  return { base, progressSchema, opt }
}

function buildSchemas(withDefaults) {
  const { base, progressSchema, opt } = buildFields(withDefaults)

  const anime = z.object({
    ...base,
    anilistId: z.number().int().nullable().optional(),
    status: z.enum(['Watching', 'Completed', 'Dropped', 'Plan to Watch', 'On Hold', 'Undecided', 'Not Interested']),
    format: z.enum(['Series', 'Movie', 'Special', 'OVA']),
    episodes: opt(progressSchema(), {}),
    rewatchCount: opt(z.number().int().nonnegative(), 0),
  })

  const manga = z.object({
    ...base,
    anilistId: z.number().int().nullable().optional(),
    status: z.enum(['Reading', 'Completed', 'Dropped', 'Plan to Read', 'On Hold', 'Undecided', 'Not Interested']),
    type: z.enum(['Manhwa', 'Manga', 'Manhua']),
    format: z.enum(['Series', 'Special']),
    chapters: opt(progressSchema(true), {}),
    rereadCount: opt(z.number().int().nonnegative(), 0),
  })

  // Jotunheim's entries; Midgard's add their origin
  const screen = z.object({
    ...base,
    tmdbId: z.number().int().nullable().optional(),
    tmdbKind: opt(z.enum(['tv', 'movie']), 'tv'),
    season: z.object({
      current: z.number().int().min(1).max(100).nullable().optional(),
      total: z.number().int().min(1).max(100).nullable().optional(),
    }).optional(),
    status: z.enum(['Watching', 'Completed', 'Dropped', 'Plan to Watch', 'On Hold', 'Undecided', 'Not Interested']),
    format: z.enum(['Series', 'Movie', 'Special']),
    episodes: opt(progressSchema(), {}),
    rewatchCount: opt(z.number().int().nonnegative(), 0),
  })

  const drama = screen.extend({ type: z.enum(['Kdrama', 'Cdrama', 'Jdrama']) })

  return { anime, manga, drama, screen }
}

export const MEDIA_SCHEMAS = buildSchemas(true)

// PUT allows partial updates with no defaults applied.
const updateBase = buildSchemas(false)
export const MEDIA_UPDATE_SCHEMAS = {
  anime: updateBase.anime.partial(),
  manga: updateBase.manga.partial(),
  drama: updateBase.drama.partial(),
  screen: updateBase.screen.partial(),
}
