// When your manga's next chapters are due, for Valhalla's Dashboard. No site
// lists that ahead of time, so the day is worked out from how often a title's
// last chapters came out (MangaUpdates, see chaptersBehind.js).
import { useCallback, useMemo } from 'react'
import { askAgain, followedIds, useLatestChapters } from '../chaptersBehind'
import { nextRelease } from '../releaseRhythm'

const NONE = []

/** { latest, state, retry, of(entry) → its chapters out today or due, note }, as DashView's `airing` */
export function useReleases(entries, enabled) {
  const ids = useMemo(() => (enabled ? followedIds(entries) : NONE), [entries, enabled])
  const latest = useLatestChapters(ids)
  const of = useCallback(entry => {
    const known = latest[Number(entry.anilistId)]
    return known ? nextRelease(known) : NONE
  }, [latest])
  const asked = ids.filter(id => latest[id])
  const some = asked.some(id => latest[id].last), failed = asked.some(id => latest[id].failed)
  return {
    latest, of,
    // What is known already shows while the rest is still being asked for
    state: some ? 'ready' : asked.length < ids.length ? 'loading' : failed ? 'error' : 'ready',
    retry: useCallback(() => askAgain(ids), [ids]),
    note: 'Expected days are worked out from each title’s last chapters.',
  }
}
