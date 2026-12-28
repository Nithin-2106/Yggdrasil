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
/** Whether it is marked Completed with a finish date that has long gone by. */
const finishedBefore = (d: Doc, at: Date) => d.status === 'Completed' && !!d.dateCompleted
  && at.getTime() - new Date(d.dateCompleted as string | Date).getTime() > LONG_AGO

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
    if (p > 0 && !past.past) events.push({ ...b, kind: 'progress', from: 0, to: p, at })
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

/** Points a title's earlier events at its entry, which got a new id when it was put back. */
export async function moveHistory(realm: Realm, doc: object) {
  const { userId, entryId, externalId, tmdbKind } = base(realm, doc as Doc) as ReturnType<typeof base> & { tmdbKind?: 'tv' | 'movie' }
  if (externalId == null) return
  try {
    await HistoryEvent.updateMany({ userId, realm, externalId, ...(tmdbKind ? { tmdbKind } : {}) }, { entryId })
  } catch (err) {
    console.error('History move failed:', err)
  }
}

/** When a change made offline really happened (sent along when it syncs), if believable. */
export function changedAt(header: unknown, now = Date.now()): number {
  const t = typeof header === 'string' ? Date.parse(header) : NaN
  return t <= now && t > now - 90 * 86400000 ? t : now
}

// An Undo, or a number put right soon after: the line it corrects is changed or
// taken out, so what never happened isn't told or counted. Returns the events
// still to be written.
async function takeBack(realm: Realm, before: Doc, after: Doc, events: Record<string, unknown>[], t: number) {
  const lastOf = async (kind: 'progress' | 'status') => {
    const [ev] = await HistoryEvent.find({ userId: after.userId, entryId: after._id, kind }).sort({ at: -1 }).limit(1).lean()
    return ev && t - ev.at.getTime() < 86400000 ? ev : null
  }
  const left: Record<string, unknown>[] = []
  for (const e of events) {
    if (e.kind === 'progress' && Number(e.to) < Number(e.from)) {
      const last = await lastOf('progress')
      if (last && last.to === e.from && Number(last.from) <= Number(e.to)) {
        if (last.from === e.to) await HistoryEvent.deleteOne({ _id: last._id })
        else await HistoryEvent.updateOne({ _id: last._id }, { to: e.to as number })
        continue
      }
    } else if (e.kind === 'status') {
      const last = await lastOf('status')
      if (last && last.to === e.from && last.from === e.to) { await HistoryEvent.deleteOne({ _id: last._id }); continue }
    }
    left.push(e)
  }
  const season = (d: Doc) => (d.season as { current?: number } | undefined)?.current ?? 0
  if (hasTmdbKind(realm) && season(after) && season(after) < season(before)) {
    const last = await lastOf('progress')
    if (last && last.from === 0 && last.to === progressOf(realm, before)) await HistoryEvent.deleteOne({ _id: last._id })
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
