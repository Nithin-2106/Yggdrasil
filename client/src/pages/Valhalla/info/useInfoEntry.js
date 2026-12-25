// client/src/pages/Valhalla/info/useInfoEntry.js
import { useState, useEffect, useCallback } from 'react'
import axios from 'axios'
import { useCachedList, changeCount, syncCachedEntry } from '../listCache'

const API = '/api/media/manga'

export function useInfoEntry({ user, authLoading, anilistId, numericId, attempt }) {
  // The reader's own entry for this title. It is only known once auth has
  // settled and the list lookup has answered (for this user and this id);
  // until then the Add/Edit button shows a neutral placeholder rather than
  // flashing "Add to My List". Signed out, there is nothing to look up.
  // The list shared with the Dashboard and My List answers at once when
  // it has been loaded this visit; the lookup below brings it up to date.
  const [lookup, setLookup] = useState({ user: null, id: null, entry: null })
  const cachedList    = useCachedList(user)
  const cachedEntry   = cachedList && numericId ? (cachedList.find(m => Number(m.anilistId) === numericId) ?? null) : null
  const lookupFresh   = !!user && lookup.user === user && lookup.id === anilistId
  // The shared list wins, so an entry removed, brought back or changed
  // anywhere else shows here too.
  const existing      = cachedList ? cachedEntry : lookupFresh ? lookup.entry : null
  const entryChecked  = !authLoading && (!user || lookupFresh || !!cachedList)
  const setExisting   = useCallback(entry => setLookup({ user, id: anilistId, entry }), [user, anilistId])

  // Resolves to the reader's entry, null (none), or undefined when the
  // lookup failed (the page still works, and says it couldn't check).
  const lookUpEntry = useCallback(
    () => {
      const since = changeCount()
      return axios.get(API, { params: { anilistId: numericId } }).then(r => {
        const entry = Array.isArray(r.data) ? (r.data[0] ?? null) : null
        if (!r.fromOfflineCopy) syncCachedEntry(user, numericId, entry, since)
        return entry
      }, () => undefined)
    },
    [numericId, user],
  )
  const fetchExisting = () => {
    if (!user) return
    const forUser = user
    lookUpEntry().then(entry => setLookup({ user: forUser, id: anilistId, entry }))
  }

  // Looked up even when AniList fails, so the entry can still be edited
  // from the failure screen.
  useEffect(() => {
    if (authLoading || !user || !numericId) return
    let cancelled = false
    lookUpEntry().then(entry => { if (!cancelled) setLookup({ user, id: anilistId, entry }) })
    return () => { cancelled = true }
  }, [authLoading, user, anilistId, numericId, lookUpEntry, attempt])

  const lookupFailed = lookupFresh && lookup.entry === undefined && !cachedList

  return { existing, entryChecked, lookupFailed, setExisting, fetchExisting }
}
