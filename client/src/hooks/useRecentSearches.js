import { useCallback, useEffect, useState } from 'react'

// The last few searches in a realm, kept only on this device.
const MAX = 6
const key = realm => `ygg:recent-search:${realm}`

function read(realm) {
  try {
    const v = JSON.parse(localStorage.getItem(key(realm)) || '[]')
    return Array.isArray(v) ? v.filter(s => typeof s === 'string').slice(0, MAX) : []
  } catch {
    return []
  }
}

/**
 * useRecentSearches('alfheim') → { recent, remember(query), forget(query), clear() }.
 * Remembering moves a repeat to the front; case is ignored when matching.
 */
export function useRecentSearches(realm) {
  const [recent, setRecent] = useState(() => read(realm))

  // Someone else's login: their searches, not the last person's
  useEffect(() => {
    const again = () => setRecent(read(realm))
    window.addEventListener('ygg:account-changed', again)
    return () => window.removeEventListener('ygg:account-changed', again)
  }, [realm])

  const save = useCallback(next => {
    setRecent(next)
    try { localStorage.setItem(key(realm), JSON.stringify(next)) } catch { /* storage full or blocked */ }
  }, [realm])

  const remember = useCallback(query => {
    const q = String(query || '').trim()
    if (q.length < 2) return
    const current = read(realm)
    save([q, ...current.filter(s => s.toLowerCase() !== q.toLowerCase())].slice(0, MAX))
  }, [realm, save])

  const forget = useCallback(query => {
    save(read(realm).filter(s => s.toLowerCase() !== String(query).toLowerCase()))
  }, [realm, save])

  const clear = useCallback(() => {
    setRecent([])
    try { localStorage.removeItem(key(realm)) } catch { /* ignore */ }
  }, [realm])

  return { recent, remember, forget, clear }
}
