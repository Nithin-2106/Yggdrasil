import { z } from 'zod'

// Shared across all three Top10 variants (anime/manga/drama-region)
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

export const dramaSlotSchema = z.object({
  ...baseSlotFields,
  tmdbId: z.number().int().nullable().optional(),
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

// Midgard Top 10 regions (must match the Top10 model's enum).
export const TOP10_REGIONS = ['Korean', 'Chinese', 'Japanese']
export const isTop10Region = (value) => TOP10_REGIONS.includes(value)

// A new Top 10 order: the current slot positions, listed in their new order
// (e.g. [2, 1, 3, …] swaps the first two). Each position exactly once.
export const reorderSchema = z.object({
  order: z.array(positionSchema).length(10, 'The new order must list all 10 positions')
    .refine(a => new Set(a).size === 10, 'The new order must list each position once'),
})

// The entries rearranged into `order`, renumbered 1–10.
export function reorderEntries(entries, order) {
  const byPos = new Map(entries.map(e => [e.position, typeof e.toObject === 'function' ? e.toObject() : { ...e }]))
  return order.map((pos, i) => ({ ...byPos.get(pos), position: i + 1 }))
}
