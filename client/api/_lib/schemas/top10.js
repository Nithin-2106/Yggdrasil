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
  format: z.string().trim().max(50).optional().default(''),
})

export const mangaSlotSchema = z.object({
  ...baseSlotFields,
  anilistId: z.number().int().nullable().optional(),
  type: z.string().trim().max(50).optional().default(''),
  format: z.string().trim().max(50).optional().default(''),
})

export const tmdbSlotSchema = z.object({
  ...baseSlotFields,
  tmdbId: z.number().int().nullable().optional(),
  tmdbKind: z.enum(['tv', 'movie']).optional(),
  type: z.string().trim().max(50).optional().default(''),
})

// Slot position must be an integer 1–10. Accepts the value already
// parsed as a number by each route (Number(position) / parseInt(...))
// before validation runs.
export const positionSchema = z
  .number()
  .int('Position must be an integer')
  .min(1, 'Position must be between 1 and 10')
  .max(10, 'Position must be between 1 and 10')

// The Top 10s of people (see ../legends.js): actresses (f) and actors (m)
export const LEGEND_LISTS = ['Korean', 'Chinese', 'Japanese', 'English'].flatMap(r => [`${r}-f`, `${r}-m`])

// The Top 10 regions of the realms TMDB fills, and of Legends (must match the
// Top10 model's enum).
const TOP10_REGIONS = {
  drama: ['Korean', 'Chinese', 'Japanese'],
  screen: ['Series', 'Movies'],
  legends: LEGEND_LISTS,
}
export const isTop10Region = (value) => Object.values(TOP10_REGIONS).flat().includes(value)

// A user's Top10 documents → { drama: { Korean: entries, … }, screen: { … }, legends: { … } }
export const byRealmAndRegion = (docs, entriesOf = d => d.entries) => Object.fromEntries(
  Object.entries(TOP10_REGIONS).map(([realm, regions]) => [
    realm,
    Object.fromEntries(docs.filter(d => regions.includes(d.region)).map(d => [d.region, entriesOf(d)])),
  ]))

// A new Top 10 order: the current slot positions, listed in their new order
// (e.g. [2, 1, 3, …] swaps the first two). Each position exactly once.
// `ids`: what the device saw in slots 1–10 before moving anything.
export const reorderSchema = z.object({
  ids: z.array(z.number().int().nullable()).length(10).optional(),
  order: z.array(positionSchema).length(10, 'The new order must list all 10 positions')
    .refine(a => new Set(a).size === 10, 'The new order must list each position once'),
})

// The entries rearranged into `order`, renumbered 1–10.
function reorderEntries(entries, order) {
  const byPos = new Map(entries.map(e => [e.position, typeof e.toObject === 'function' ? e.toObject() : { ...e }]))
  return order.map((pos, i) => ({ ...byPos.get(pos), position: i + 1 }))
}

// Another device changed the Top 10 since this one read it: nothing is
// written, and the answer carries the list as it is now.
const changed = doc => ({ status: 409, body: { message: 'Your Top 10 was changed on another device. This is how it looks now.', entries: doc.entries } })

/**
 * Writes `entry` into one slot of the Top 10 that `where` finds, in one step.
 * `was` (?was=) is the title the device saw there, '' for none; without it the
 * slot is written whatever it holds. A title already in another slot (put
 * there from another device) isn't written twice. → { status, body }
 */
export async function setSlot(Model, where, idKey, position, was, entry) {
  const seen = was === undefined ? {} : { [idKey]: Number(was) || null }
  // (a film and a series can share a TMDB number; without a kind it is a series)
  const same = { [idKey]: entry[idKey], ...(idKey === 'tmdbId' ? { tmdbKind: entry.tmdbKind === 'movie' ? 'movie' : { $in: ['tv', null] } } : {}) }
  const once = entry[idKey] == null ? [] : [{ entries: { $not: { $elemMatch: { ...same, position: { $ne: position } } } } }]
  const doc = await Model.findOneAndUpdate(
    { ...where, $and: [{ entries: { $elemMatch: { position, ...seen } } }, ...once] },
    { $set: { 'entries.$[slot]': { ...entry, position } } },
    { returnDocument: 'after', runValidators: true, arrayFilters: [{ 'slot.position': position }] })
  if (doc) return { status: 200, body: doc }
  const now = await Model.findOne(where)
  return now?.entries.some(e => e.position === position) ? changed(now) : { status: 404, body: { message: 'Slot not found' } }
}

/**
 * Reorders the Top 10 that `where` finds. A slot changed in between is read
 * again, not written over. → { status, body }
 */
export async function reorderTop10(Model, where, idKey, { order, ids }) {
  for (let tries = 0; ; tries++) {
    const doc = await Model.findOne(where)
    if (!doc) return { status: 404, body: { message: 'List not found' } }
    if (ids && doc.entries.some(e => (e[idKey] ?? null) !== ids[e.position - 1])) return changed(doc)
    const done = await Model.findOneAndUpdate(
      { _id: doc._id, ...(tries < 3 ? { updatedAt: doc.updatedAt ?? null } : {}) },
      { $set: { entries: reorderEntries(doc.entries, order) } },
      { returnDocument: 'after', runValidators: true })
    if (done) return { status: 200, body: done }
    if (tries >= 3) return changed(await Model.findOne(where) || doc)
  }
}
