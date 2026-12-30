// When your manga's next chapters are due, for Valhalla's Dashboard. No site
// lists that ahead of time, so the day is worked out from how often a title's
// last chapters came out (MangaUpdates, see chaptersBehind.js).
import { useCallback, useMemo } from 'react'
import { askAgain, followedIds, isOffline, useLatestChapters } from '../chaptersBehind'
import { releasesOf } from '../releaseRhythm'

const NONE = []

/** { latest, state, retry, of(entry) → its chapters out this week or due, note }, as DashView's `airing` */
export function useReleases(entries, enabled) {
  const ids = useMemo(() => (enabled ? followedIds(entries) : NONE), [entries, enabled])
  const latest = useLatestChapters(ids)
  const of = useCallback(entry => {
    const known = latest[Number(entry.anilistId)]
    return known ? releasesOf(known) : NONE
  }, [latest])
  const asked = ids.filter(id => latest[id])
  const some = asked.some(id => latest[id].last), failed = asked.some(id => latest[id].failed)
  // What is known already shows while the rest is still being asked for
  const state = some ? 'ready' : asked.length < ids.length ? (isOffline() ? 'error' : 'loading') : failed ? 'error' : 'ready'
  const retry = useCallback(() => askAgain(ids), [ids])
  return useMemo(() => ({ latest, of, state, retry, note: 'Expected days are worked out from each title’s last chapters.' }), [latest, of, state, retry])
}
