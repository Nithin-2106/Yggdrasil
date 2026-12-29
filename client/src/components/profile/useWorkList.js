// Your list beside titles from the catalogue: which of them are on it
import { useCallback } from 'react'

/** list: the realm's hand on its list (story/storyList.js); its find must stay the same function while the list does. */
export function useWorkList({ signedIn, ready, failed, retry, find: findPart }) {
  return { signedIn, ready, failed, retry, find: useCallback(work => findPart(work.part), [findPart]) }
}
