import { useCallback } from 'react'
import { useSearchParams } from 'react-router-dom'
import { paramsNow } from '../../utils/urlNow'

/**
 * Page state kept in the URL query string next to `?page=…`, so Back,
 * reloads and shared links come back to the same tab, filter and sort.
 * `update({ key: value })` replaces the current history entry (changing a
 * filter shouldn't add a Back step); `null`/`''` removes the key, so
 * defaults stay out of the URL.
 */
export function useUrlParams() {
  const [params, setParams] = useSearchParams()
  const update = useCallback(changes => {
    setParams(prev => {
      const next = paramsNow(prev)
      for (const [k, v] of Object.entries(changes)) {
        if (v == null || v === '') next.delete(k)
        else next.set(k, String(v))
      }
      return next
    }, { replace: true })
  }, [setParams])
  return [params, update]
}

/** The param's value if it is one of `allowed`, else `fallback`. */
export function pick(params, key, allowed, fallback) {
  const v = params.get(key)
  return allowed.includes(v) ? v : fallback
}
