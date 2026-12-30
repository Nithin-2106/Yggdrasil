// Your dramas, series and films, and who plays in the ones you scored
import { useCallback, useEffect, useMemo, useState } from 'react'
import axios from 'axios'
import { TMDB_REALMS } from '../../utils/tmdbRules'
import { loadCredits } from '../Oracle/tasteCredits'

/** { entries, mine: Map 'tv:1' → { status, rating, realm }, ready, failed, retry } */
export function useMine(uid) {
  const [state, setState] = useState({ uid: null }), [attempt, setAttempt] = useState(0)
  const retry = useCallback(() => setAttempt(n => n + 1), [])
  useEffect(() => {
    if (!uid) return undefined
    let live = true
    Promise.allSettled(TMDB_REALMS.map(k => axios.get(`/api/media/${k}`))).then(rs => {
      if (!live) return
      const ok = r => r.status === 'fulfilled' && Array.isArray(r.value.data)
      setState(was => ({
        uid, failed: rs.some(r => !ok(r)),
        // A list that didn't load this time stays as it was
        entries: rs.flatMap((r, i) => (ok(r) ? r.value.data.map(e => ({ ...e, __type: TMDB_REALMS[i] })) : was.uid === uid ? was.entries.filter(e => e.__type === TMDB_REALMS[i]) : [])),
      }))
    })
    return () => { live = false }
  }, [uid, attempt])
  // Something was planned, here or elsewhere
  useEffect(() => { window.addEventListener('ygg:list-changed', retry); return () => window.removeEventListener('ygg:list-changed', retry) }, [retry])
  const own = state.uid === uid ? state : null
  const entries = own?.entries
  const mine = useMemo(() => new Map((entries || []).filter(e => e.tmdbId).map(e => [`${e.tmdbKind === 'movie' ? 'movie' : 'tv'}:${e.tmdbId}`, { status: e.status, rating: Number(e.rating) || 0, realm: e.__type }])), [entries])
  return { entries: entries || [], mine, ready: !!own, failed: !!own?.failed, retry }
}

/** Who plays in what you scored, as the Oracle keeps it: { credits, loading }. */
export function useCredits(uid, entries, ready) {
  const [state, setState] = useState({ uid: null })
  useEffect(() => {
    if (!uid || !ready) return undefined
    let live = true
    loadCredits(uid, entries, u => setState({ uid, credits: u.credits, loading: u.tmdb.state === 'loading' }), () => live)
    return () => { live = false }
  }, [uid, entries, ready])
  return state.uid === uid ? state : { credits: {}, loading: true }
}
