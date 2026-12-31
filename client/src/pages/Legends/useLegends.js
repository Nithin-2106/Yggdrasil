// What you keep in Legends (see api/_lib/legends.js), and changing it
import { useCallback, useEffect, useRef, useState } from 'react'
import { changeLegends, fetchLegends, forgetLegendIds } from '../../utils/legends'

const seats = all => JSON.stringify(Object.entries(all?.lists || {}).map(([k, l]) => [k, ...l.map(e => `${e.position}:${e.tmdbId}`).sort()]).sort())

/**
 * { all, given, failed, reload, change, setPerson, setList }
 * all: { lists, people, bench, history, shown }, or null until it is here.
 * given: grows whenever the lists changed elsewhere than on the board.
 */
export function useLegends(uid) {
  const [state, setState] = useState({ uid: null, given: 0 }), [attempt, setAttempt] = useState(0)
  const turn = useRef(0) // answers to anything but the latest change are old news
  const line = useRef(Promise.resolve()), waiting = useRef(0) // changes are sent one after another
  const latest = useRef(null)
  useEffect(() => { latest.current = state.uid === uid ? state.all : null })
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

  // Sends a change after the ones before it, and shows the answer. When
  // something newer happened on the page meanwhile, all is read once more.
  const send = useCallback((body, own) => {
    waiting.current++
    const sent = line.current.then(() => changeLegends(body))
    line.current = sent.catch(() => { /* its caller says so */ })
    return sent.then(({ position, ...all }) => {
      if (own === turn.current) setState(s => ({ uid, all, given: s.given + ('photo' in (body.set || {}) || seats(all) !== seats(s.all) ? 1 : 0) }))
      else if (waiting.current === 1) reload()
      return position
    }).finally(() => { waiting.current-- })
  }, [uid, reload])
  const change = useCallback(body => send(body, ++turn.current), [send])

  /** A title, note, photo… of one person: on screen at once, and taken back when it can't be saved. */
  const setPerson = useCallback(async (id, set) => {
    const put = values => setState(s => (s.uid === uid && s.all ? { ...s, all: { ...s.all, people: { ...s.all.people, [id]: { ...s.all.people[id], ...values } } } } : s))
    const was = latest.current?.people[id]
    put(set)
    try { await send({ do: 'person', id, set }, ++turn.current) }
    catch (err) { put(Object.fromEntries(Object.keys(set).map(k => [k, was?.[k]]))); throw err }
  }, [uid, send])

  /** The board changed a list itself, and saved it. */
  const setList = useCallback((key, entries) => {
    forgetLegendIds()
    if (waiting.current) turn.current++ // an answer on its way may not know of it
    setState(s => {
      if (s.uid !== uid || !s.all) return s
      const seated = entries.filter(e => e.tmdbId), at = new Set(seated.map(e => e.tmdbId)), { lists, people, bench } = s.all
      if (seated.map(e => `${e.position}:${e.tmdbId}`).join() === (lists[key] || []).map(e => `${e.position}:${e.tmdbId}`).join()) return s
      return { ...s, all: { ...s.all,
        lists: { ...lists, [key]: seated },
        people: { ...people, ...Object.fromEntries(seated.map(e => [e.tmdbId, { ...people[e.tmdbId], name: e.title, photo: e.coverImage }])) },
        bench: { ...bench, [key]: (bench[key] || []).filter(i => !at.has(i)) } } }
    })
  }, [uid])

  const own = state.uid === uid ? state : { given: 0 }
  return { all: own.all || null, given: own.given, failed: !!own.failed, reload, change, setPerson, setList }
}
