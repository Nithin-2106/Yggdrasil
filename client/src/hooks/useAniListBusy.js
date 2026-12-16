import { useSyncExternalStore } from 'react'
import { isAniListBusy, subscribeAniListBusy } from '../utils/anilistClient'

/**
 * True while AniList's rate limit is holding requests back. Show a short
 * "AniList is busy, retrying…" note while it is true, so a long wait never
 * looks like a frozen page.
 */
export function useAniListBusy() {
  return useSyncExternalStore(subscribeAniListBusy, isAniListBusy, () => false)
}
