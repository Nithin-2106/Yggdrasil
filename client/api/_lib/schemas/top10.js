import { z } from 'zod'

// Shared across the Top10 variants (anime, manga, TMDB regions)
const baseSlotFields = {
  title: z.string().trim().max(500).optional().default(''),
  coverImage: z.string().trim().max(2048).optional().default(''),
  year: z.number().int().nullable().optional(),
}

export const animeSlotSchema = z.object({
  ...baseSlotFields,
  anilistId: z.number().int().nullable().optional(),
  format: z.string().trim().optional().default(''),
})

export const mangaSlotSchema = z.object({
  ...baseSlotFields,
  anilistId: z.number().int().nullable().optional(),
  type: z.string().trim().optional().default(''),
  format: z.string().trim().optional().default(''),
})

export const tmdbSlotSchema = z.object({
  ...baseSlotFields,
  tmdbId: z.number().int().nullable().optional(),
  tmdbKind: z.enum(['tv', 'movie']).optional(),
  type: z.string().trim().optional().default(''),
})

// Slot position must be an integer 1–10. Accepts the value already
// parsed as a number by each route (Number(position) / parseInt(...))
// before validation runs.
export const positionSchema = z
  .number()
  .int('Position must be an integer')
  .min(1, 'Position must be between 1 and 10')
  .max(10, 'Position must be between 1 and 10')

// The Top 10 regions of the realms TMDB fills (must match the Top10 model's
// enum).
const TOP10_REGIONS = {
  drama: ['Korean', 'Chinese', 'Japanese'],
  screen: ['Series', 'Movies'],
}
export const isTop10Region = (value) => Object.values(TOP10_REGIONS).flat().includes(value)

// A user's Top10 documents → { drama: { Korean: entries, … }, screen: { … } }
export const byRealmAndRegion = (docs, entriesOf = d => d.entries) => Object.fromEntries(
  Object.entries(TOP10_REGIONS).map(([realm, regions]) => [
    realm,
    Object.fromEntries(docs.filter(d => regions.includes(d.region)).map(d => [d.region, entriesOf(d)])),
  ]))

// A new Top 10 order: the current slot positions, listed in their new order
// (e.g. [2, 1, 3, …] swaps the first two). Each position exactly once.
export const reorderSchema = z.object({
  order: z.array(positionSchema).length(10, 'The new order must list all 10 positions')
    .refine(a => new Set(a).size === 10, 'The new order must list each position once'),
})

// The entries rearranged into `order`, renumbered 1–10.
function reorderEntries(entries, order) {
  const byPos = new Map(entries.map(e => [e.position, typeof e.toObject === 'function' ? e.toObject() : { ...e }]))
  return order.map((pos, i) => ({ ...byPos.get(pos), position: i + 1 }))
}

/**
 * Reorders the Top 10 that `where` finds; null when there is none. A slot
 * changed on another device in between is read again, not written over.
 */
export async function reorderTop10(Model, where, order) {
  for (let tries = 0; ; tries++) {
    const doc = await Model.findOne(where)
    if (!doc) return null
    const done = await Model.findOneAndUpdate(
      { _id: doc._id, ...(tries < 3 ? { updatedAt: doc.updatedAt ?? null } : {}) },
      { $set: { entries: reorderEntries(doc.entries, order) } },
      { returnDocument: 'after', runValidators: true })
    if (done || tries >= 3) return done
  }
}
