// Turns a change to a list entry into history events. Called by the media
// handlers after a create or update; failures are logged, never surfaced, so
// history can't break saving.
import HistoryEvent from './models/HistoryEvent.js'
import { EXTERNAL_ID, hasTmdbKind, type MediaType as Realm } from './models/mediaModels.js'

type Doc = Record<string, unknown> & { _id: unknown; userId: unknown }

const PROGRESS_FIELD: Record<Realm, string> = { anime: 'episodes', manga: 'chapters', drama: 'episodes', screen: 'episodes' }

const progressOf = (realm: Realm, d: Doc | null | undefined): number => {
  const p = d?.[PROGRESS_FIELD[realm]] as { current?: number } | undefined
  return typeof p?.current === 'number' ? p.current : 0
}

function base(realm: Realm, d: Doc) {
  return {
    userId: d.userId,
    realm,
    entryId: d._id,
    externalId: (d[EXTERNAL_ID[realm]] as number | null | undefined) ?? null,
    ...(hasTmdbKind(realm) ? { tmdbKind: (d.tmdbKind as string) || 'tv' } : {}),
    ...(realm === 'anime' && d.format === 'Movie' ? { film: true } : {}),
    title: String(d.title || ''),
    coverImage: String(d.coverImage || ''),
    status: String(d.status || ''),
  }
}

// Two days, so no time zone makes today look like the past
const LONG_AGO = 2 * 86400000
const longAgo = (d: unknown, at: Date) => !!d && at.getTime() - new Date(d as string | Date).getTime() > LONG_AGO
/** Whether it is marked Completed with a finish date that has long gone by. */
const finishedBefore = (d: Doc, at: Date) => d.status === 'Completed' && longAgo(d.dateCompleted, at)

/** Events for one change. `before` is null for a newly added entry. */
function historyEventsFor(realm: Realm, beforeIn: object | null, afterIn: object, at: Date) {
  const before = beforeIn as Doc | null
  const after = afterIn as Doc
  const b = base(realm, after)
  const events: Record<string, unknown>[] = []
  // Something you finished long ago wasn't watched on the day you wrote it down
  const past = before?.status !== 'Completed' && finishedBefore(after, at) ? { past: true } : {}
  if (!before) {
    events.push({ ...b, ...past, kind: 'added', from: null, to: after.status ?? null, at })
    const p = progressOf(realm, after)
    // Nor are the episodes of something you have been watching for longer
    const underWay = !after.dateCompleted && longAgo(after.dateStarted, at)
    if (p > 0 && !past.past && !underWay) events.push({ ...b, kind: 'progress', from: 0, to: p, at })
    if (typeof after.rating === 'number') events.push({ ...b, kind: 'rating', from: null, to: after.rating, at })
    return events
  }
  // A new season (Midgard, Jotunheim) restarts episode counts: count it from 0, not as a step back.
  const seasonOf = (d: Doc) => (d.season as { current?: number } | undefined)?.current ?? null
  // Only naming the season (or going back to the whole show) isn't a new one.
  const s0 = seasonOf(before)
  const s1 = seasonOf(after)
  const seasons = hasTmdbKind(realm) && s0 != null && s1 != null ? s1 - s0 : 0
  const p0 = seasons > 0 ? 0 : progressOf(realm, before)
  const p1 = progressOf(realm, after)
  // Back in an earlier season, its episodes aren't watched again
  if (p1 !== p0 && seasons >= 0 && !(past.past && !p0)) events.push({ ...b, kind: 'progress', from: p0, to: p1, at })
  if (before.status !== after.status) events.push({ ...b, ...past, kind: 'status', from: before.status ?? null, to: after.status ?? null, at })
  const r0 = typeof before.rating === 'number' ? before.rating : null
  const r1 = typeof after.rating === 'number' ? after.rating : null
  if (r0 !== r1) events.push({ ...b, kind: 'rating', from: r0, to: r1, at })
  return events
}

/** Points the earlier events of titles at their entries, which got new ids when they were added again. */
export async function moveHistory(realm: Realm, docs: object[]) {
  try {
    const entries = docs.map(d => base(realm, d as Doc) as ReturnType<typeof base> & { tmdbKind?: 'tv' | 'movie' })
    if (!entries.length) return
    const known = new Set(await HistoryEvent.distinct('externalId', { userId: entries[0].userId, realm }))
    const moves = entries.filter(e => known.has(e.externalId)).map(({ userId, entryId, externalId, tmdbKind, title }) => ({
      updateMany: { filter: { userId, realm, externalId, ...(tmdbKind ? { tmdbKind } : {}), ...(externalId == null ? { title } : {}) }, update: { entryId } },
    }))
    if (moves.length) await HistoryEvent.bulkWrite(moves as never, { ordered: false })
  } catch (err) {
    console.error('History move failed:', err)
  }
}

/** When a change made offline really happened (sent along when it syncs), if believable. */
export function changedAt(header: unknown, now = Date.now()): number {
  const t = typeof header === 'string' ? Date.parse(header) : NaN
  return t <= now && t > now - 90 * 86400000 ? t : now
}

// An Undo, or a number put right soon after: the lines it corrects are changed
// or taken out, so what never happened isn't told or counted. Returns the
// events still to be written.
async function takeBack(realm: Realm, before: Doc, after: Doc, events: Record<string, unknown>[], t: number) {
  // The last day's lines of one kind, newest first
  const linesOf = (kind: 'progress' | 'status', limit: number) => HistoryEvent
    .find({ userId: after.userId, entryId: after._id, kind, at: { $gt: new Date(t - 86400000) } }).sort({ at: -1 }).limit(limit).lean()
  // The steps up that led to `from`, each starting where the one before it
  // ended, back to the one that starts at `to` or under it
  const stepsBack = async (from: number, to: number) => {
    const steps = []
    let at = from
    for (const ev of await linesOf('progress', 300)) {
      if (ev.to !== at || Number(ev.from) >= Number(ev.to)) break
      steps.push(ev)
      at = Number(ev.from)
      if (at <= to) break
    }
    return { steps, at }
  }
  const drop = (evs: Awaited<ReturnType<typeof linesOf>>) => HistoryEvent.deleteMany({ _id: { $in: evs.map(ev => ev._id) } })
  const left: Record<string, unknown>[] = []
  for (const e of events) {
    if (e.kind === 'progress' && Number(e.to) < Number(e.from)) {
      const to = Number(e.to)
      const { steps, at } = await stepsBack(Number(e.from), to)
      const spans = at < to ? steps.pop() : null // it starts lower: only its end was wrong
      await drop(steps)
      if (spans) await HistoryEvent.updateOne({ _id: spans._id }, { to })
      if (at <= to) continue
      e.from = at // the rest was longer ago: a line of its own
    } else if (e.kind === 'status') {
      const [last] = await linesOf('status', 1)
      if (last && last.to === e.from && last.from === e.to) { await HistoryEvent.deleteOne({ _id: last._id }); continue }
    }
    left.push(e)
  }
  const season = (d: Doc) => (d.season as { current?: number } | undefined)?.current ?? 0
  if (hasTmdbKind(realm) && season(after) && season(after) < season(before)) {
    const { steps, at } = await stepsBack(progressOf(realm, before), 0)
    if (at === 0) await drop(steps)
  }
  return left
}

export async function recordHistory(realm: Realm, before: object | null, after: object, t = Date.now()) {
  try {
    // One save can make several events: a millisecond apart, so paging by time
    // never splits them and they keep their order (newest last).
    const made = historyEventsFor(realm, before, after, new Date(t))
    const kept = before ? await takeBack(realm, before as Doc, after as Doc, made, t) : made
    const events = kept.map((e, i) => ({ ...e, at: new Date(t + i) }))
    if (events.length) await HistoryEvent.insertMany(events, { ordered: false })
  } catch (err) {
    console.error('History write failed:', err)
  }
}
