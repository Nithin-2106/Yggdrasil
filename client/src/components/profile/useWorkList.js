// Your list beside titles from the catalogue: which of them are on it, and
// how one is added (storyList.js)
import { useCallback, useEffect, useRef } from 'react'

/** list: the realm's hand on its list (story/storyList.js); its find must stay the same function while the list does. */
export function useWorkList({ signedIn, ready, failed, retry, find: findPart, create }) {
  const now = useRef(create)
  useEffect(() => { now.current = create })
  return { signedIn, ready, failed, retry, create: useCallback((...what) => now.current(...what), []), find: useCallback(work => findPart(work.part), [findPart]) }
}
