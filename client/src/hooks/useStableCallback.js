import { useCallback, useLayoutEffect, useRef } from 'react'

/**
 * A callback that keeps the same identity for good and always runs the
 * latest `fn`, so memoised rows don't re-render because a handler was
 * written inline. For events only, never to call while rendering.
 */
export function useStableCallback(fn) {
  const latest = useRef(fn)
  useLayoutEffect(() => { latest.current = fn })
  return useCallback((...args) => latest.current(...args), [])
}
