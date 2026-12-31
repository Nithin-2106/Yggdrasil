// client/src/pages/Alfheim/info/useOwnEntry.js
// The signed-in user's own list entry for the title on the Info page
import { useState, useEffect, useCallback } from 'react'
import axios from 'axios'
import { subscribeEntryChanges, useAnimeList } from '../listStore'
import { isOfflineId } from '../../../utils/offline'

const API = '/api/media/anime'

export function useOwnEntry({ user, authLoading, anilistId, validId }) {
  // The user's own entry for this title. It belongs to one user + title
  // (`lookup.key`), so a stale answer is never shown, and until the check
  // has finished the page shows neither "Add" nor the entry.
  const userKey   = user ? String(user._id || user.id || user.email || 'me') : null
  const lookupKey = `${userKey}:${anilistId}`
  const [lookup, setLookup] = useState({ key: null, entry: null, failed: false })
  const lookupCurrent = !!user && lookup.key === lookupKey
  const found         = lookupCurrent ? lookup.entry : null
  // Added offline and sent since: the shared list has it with its real id
  const { byAnilistId, status, standIn } = useAnimeList()
  // …and it answers when asking for this one entry failed
  const listed        = byAnilistId.get(Number(anilistId)) || null
  const asked         = lookupCurrent && lookup.failed && !lookup.entry
  const fromList      = asked && status === 'ready' && !standIn
  const existing      = fromList ? listed : found && isOfflineId(found._id) ? listed || found : found
  const existingReady = !authLoading && (!user || lookupCurrent)
  // The check itself failed: not the same as "not in your list"
  const lookupFailed  = asked && !fromList
  const setExisting   = useCallback(entry => setLookup({ key: lookupKey, entry, failed: false }), [lookupKey])

  // Resolves to the entry (or null), or undefined when the lookup failed
  const lookUpEntry = useCallback(
    () => axios.get(API, { params: { anilistId: Number(anilistId) } })
      .then(r => (Array.isArray(r.data) ? (r.data[0] ?? null) : null))
      .catch(() => undefined),
    [anilistId],
  )
  // A failed lookup keeps what's known (the page still works without it),
  // stops the waiting and is flagged, so it can say so and offer Retry
  const applyLookup = useCallback(entry => setLookup(l => (
    entry === undefined
      ? { key: lookupKey, entry: l.key === lookupKey ? l.entry : null, failed: true }
      : { key: lookupKey, entry, failed: false }
  )), [lookupKey])
  const fetchExisting = useCallback(() => {
    if (user && validId) lookUpEntry().then(applyLookup)
  }, [user, validId, lookUpEntry, applyLookup])
  // Back to "checking" while it asks again
  const retryLookup = () => { setLookup(l => ({ ...l, key: null })); fetchExisting() }

  // Even when AniList fails, the user's own entry is looked up so it can
  // still be edited or deleted from the failure screen. Signed out (once
  // auth has settled) there is nothing to look up.
  useEffect(() => {
    if (authLoading || !user || !validId) return
    let cancelled = false
    lookUpEntry().then(entry => { if (!cancelled) applyLookup(entry) })
    return () => { cancelled = true }
  }, [authLoading, user, validId, lookUpEntry, applyLookup])

  // Changes made elsewhere in the realm (a quick status change, an Undo that
  // puts a removed entry back) show here too
  useEffect(() => {
    if (!user || !validId) return
    return subscribeEntryChanges(change => {
      const id = Number(anilistId)
      if (change.type === 'upsert' && Number(change.entry?.anilistId) === id) setExisting(change.entry)
      if (change.type === 'remove' && Number(change.entry?.anilistId) === id) setExisting(null)
    })
  }, [user, validId, anilistId, setExisting])

  return { existing, existingReady, lookupFailed, setExisting, fetchExisting, retryLookup }
}
