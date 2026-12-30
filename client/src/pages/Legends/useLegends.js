// What you keep in Legends (see api/_lib/legends.js), and changing it
import { useCallback, useEffect, useRef, useState } from 'react'
import { changeLegends, fetchLegends, forgetLegendIds } from '../../utils/legends'

/**
 * { all, given, failed, reload, change, setPerson, setList }
 * all: { lists, people, bench, history, shown }, or null until it is here.
 * given: grows whenever the lists changed elsewhere than on the board.
 */
export function useLegends(uid) {
  const [state, setState] = useState({ uid: null, given: 0 }), [attempt, setAttempt] = useState(0)
  const turn = useRef(0) // answers to anything but the latest change are old news
  useEffect(() => {
    if (!uid) return undefined
    let live = true
    const own = ++turn.current
    fetchLegends().then(
      all => { if (live && own === turn.current) setState(s => ({ uid, all, given: s.given + 1 })) },
      () => { if (live) setState(s => (s.uid === uid && s.all ? s : { uid, all: null, failed: true, given: 0 })) })
    return () => { live = false }
  }, [uid, attempt])
  const reload = useCallback(() => { forgetLegendIds(); setAttempt(n => n + 1) }, [])

  /** Sends one change; the page shows the answer. */
  const change = useCallback(async body => {
    const own = ++turn.current
    const { position, ...all } = await changeLegends(body)
    if (own === turn.current) setState(s => ({ uid, all, given: s.given + 1 }))
    return position
  }, [uid])

  /** A title, note, photo… of one person: on screen at once. */
  const setPerson = useCallback(async (id, set) => {
    setState(s => s.all && ({ ...s, all: { ...s.all, people: { ...s.all.people, [id]: { ...s.all.people[id], ...set } } } }))
    const own = ++turn.current
    try {
      const all = await changeLegends({ do: 'person', id, set })
      if (own === turn.current) setState(s => ({ uid, all, given: s.given + ('photo' in set ? 1 : 0) }))
    } catch (err) { reload(); throw err }
  }, [uid, reload])

  /** The board changed a list itself, and saved it. */
  const setList = useCallback((key, entries) => {
    forgetLegendIds()
    setState(s => {
      if (!s.all) return s
      const seated = entries.filter(e => e.tmdbId), at = new Set(seated.map(e => e.tmdbId)), { lists, people, bench } = s.all
      if (seated.map(e => `${e.position}:${e.tmdbId}`).join() === (lists[key] || []).map(e => `${e.position}:${e.tmdbId}`).join()) return s
      return { ...s, all: { ...s.all,
        lists: { ...lists, [key]: seated },
        people: { ...people, ...Object.fromEntries(seated.map(e => [e.tmdbId, { ...people[e.tmdbId], name: e.title, photo: e.coverImage }])) },
        bench: { ...bench, [key]: (bench[key] || []).filter(i => !at.has(i)) } } }
    })
  }, [])

  const own = state.uid === uid ? state : { given: 0 }
  return { all: own.all || null, given: own.given, failed: !!own.failed, reload, change, setPerson, setList }
}
