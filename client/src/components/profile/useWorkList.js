// Your list on a character's or a person's page: which of the works are on
// it, and a + that plans one, with an Undo.
import { useCallback, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'

/** Tells works apart: TMDB numbers its films and series separately. */
export const workKey = work => `${work.kind || work.part?.tmdbKind || ''}:${work.id}`

/**
 * list: the realm's hand on its list (story/storyList.js) with
 * toast(message, undo). find must stay the same function while the list does.
 */
export function useWorkList(list, plan) {
  const { signedIn, ready, failed, retry, find: findPart, toast } = list
  const navigate = useNavigate(), { pathname, search } = useLocation()
  const [adding, setAdding] = useState(() => new Set())
  const find = useCallback(work => findPart(work.part), [findPart])

  /** Resolves true once it is in your list. */
  const onAdd = async work => {
    if (!signedIn) { navigate('/profile', { state: { from: pathname + search } }); return false }
    const key = workKey(work)
    if (adding.has(key)) return false
    let there = false
    setAdding(s => new Set(s).add(key))
    try {
      const entry = await list.create(work.part, { status: plan })
      there = true
      toast(entry ? `Added “${work.title}” to ${plan}` : `“${work.title}” was already in your list`, entry ? () => list.drop(entry) : null)
    } catch (err) {
      toast(err?.response?.data?.message || `Couldn’t add “${work.title}”. Try again.`, null)
    }
    setAdding(s => { const left = new Set(s); left.delete(key); return left })
    return there
  }
  return { signedIn, ready, failed, retry, find, plan, adding, onAdd }
}
