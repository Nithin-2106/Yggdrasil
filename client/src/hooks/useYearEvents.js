// One calendar year of your watch and read history. Events load newest first,
// so older pages follow until the whole year is here.
import { useCallback, useEffect, useMemo, useState } from 'react'
import { fetchHistory, fetchHistoryYear } from '../utils/history'

const NONE = { uid: null, events: null, more: false, first: null }

/** { events: the year's, or null while they load; first: when your history began; failed, retry } */
export function useYearEvents(uid, year) {
  const [story, setStory] = useState(NONE)
  const [failedYear, setFailed] = useState(null)
  const failed = failedYear === year // (another year is tried afresh)
  const mine = story.uid === uid ? story : NONE
  const last = mine.events?.at(-1)?.at
  const whole = !!mine.events && (!mine.more || (!!last && new Date(last) < new Date(year, 0, 1)))

  useEffect(() => {
    if (!uid || whole || failed) return undefined
    let live = true
    const read = mine.events ? fetchHistory({ before: last, limit: 500 }) : fetchHistoryYear()
    read.then(r => {
      if (live) setStory({ uid, events: [...(mine.events || []), ...r.events], more: r.more && r.events.length > 0, first: mine.first || r.first })
    }).catch(() => { if (live) setFailed(year) })
    return () => { live = false }
  }, [uid, year, whole, failed, last, mine.events, mine.first])

  const events = useMemo(() => (whole ? mine.events.filter(e => new Date(e.at).getFullYear() === year) : null), [whole, mine.events, year])
  return { events, first: mine.first, failed: failed && !whole, retry: useCallback(() => setFailed(null), []) }
}
