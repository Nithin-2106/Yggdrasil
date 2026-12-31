// The Top 10 section every realm Dashboard shows: ten ranked slots to fill
// from a search picker, reorder by dragging a poster (or with the arrow
// keys), edit, and clear with Undo. Signed out, the slots lead to
// sign-in. The TMDB realms keep more than one Top 10, with tabs to switch.
//
// The realm's adapter (pages/<Realm>/dashboard/top10Adapter.js) says what
// differs:
//   idKey                 'anilistId' | 'tmdbId': the field naming a title
//   api                   { list(region), slot(region, pos), reorder(region) } URLs
//                         (a slot's ?was= tells the server what is in it on screen)
//   regions               null, or { list, initial, storageKey, Tabs }
//   emptySlot(i)          an empty slot i + 1, in the realm's shape
//   entryBody(entry, pos) what Undo PUTs back for a cleared title
//   itemBody(item, pos, region)  what the picker PUTs for a search result
//   cardTone(entry, C)    the poster's colour
//   PosterLink, Cover     the poster's link and image (realm components)
//   search(q, region)     resolves to results; rejects when unreachable
//   resultId, resultTitle, resultTone, ResultCover    how a result shows
//   SearchBusy, SearchError, LoadError                realm notices
//   useDialog(onClose, inputRef)   the realm's dialog hook; returns the ref
//   railMemoryKey         the rail's scroll-memory name
//   labels                wording
import { useState, useEffect, useRef, useCallback, useMemo } from 'react'
import axios from 'axios'
import { useNavigate, useLocation } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'
import { useDashTheme } from './dashTheme'
import { srOnly } from './dashKit'
import { emptyEntries, normaliseEntries, movedOrder, slotSeen, undoSlot } from './top10Model'
import { SectionHeader, HorizontalScroll } from './DashUI'
import { Top10Card, Top10Skeleton } from './Top10Card'
import Top10SearchModal from './Top10SearchModal'

// How a poster is picked up: by a finger, which first rests on it, or a mouse
const byFinger = !!window.matchMedia?.('(pointer: coarse)').matches

function storedRegion(regions) {
  if (!regions) return null
  try {
    const r = sessionStorage.getItem(regions.storageKey)
    return regions.list.includes(r) ? r : regions.initial
  } catch { return regions.initial }
}

// showUndo(message, undo): the realm's toast with an Undo button
// given: the list's entries, from a page that has them already (Legends); a new
// one replaces what is on screen. onChange(entries): the list as it now is.
export default function Top10Board({ adapter, showUndo, isCompact, given, onChange }) {
  const { C, FONT, prefix } = useDashTheme()
  const { idKey, api, regions, labels } = adapter
  const { user, loading: authLoading } = useAuth()
  // Who the list belongs to (the user object itself is replaced when the
  // profile refreshes, which mustn't reload the Top 10)
  const userKey = user ? String(user.id ?? user._id ?? 'user') : null
  const navigate = useNavigate()
  const location = useLocation()
  // Sign-in comes back here afterwards (ProfilePage reads state.from)
  const signIn = () => navigate('/profile', { state: { from: location.pathname + location.search } })

  const [region, setRegionRaw] = useState(() => storedRegion(regions))
  // The last list that arrived, with what it belongs to (user, region,
  // attempt). A different user, region or a retry means it's stale: the
  // rail shows the skeleton and nothing can be edited until the real list
  // is in, since picking into placeholder slots would overwrite the Top 10.
  // An action error and the open picker belong to that list too, so they
  // go with it.
  const [loaded,  setLoaded]  = useState(null)
  const [attempt, setAttempt] = useState(0)
  // Drag to reorder: { from, to, dx, w } while a poster is being dragged
  const [drag,       setDrag]       = useState(null)
  const [reordering, setReordering] = useState(false)
  const [liveMsg,    setLiveMsg]    = useState('')
  const slotEls    = useRef([])
  const dragRef    = useRef(null)
  const sectionRef = useRef(null)

  const current = !authLoading && loaded && loaded.user === userKey && loaded.region === region && loaded.attempt === attempt
  const blank   = useMemo(() => emptyEntries(adapter.emptySlot), [adapter])
  const status  = current ? loaded.status : 'loading'
  const entries = current ? loaded.entries : blank
  const actionError = current ? loaded.actionError : ''
  const modalSlot   = current && status === 'ready' ? loaded.modalSlot : null

  // Latest region and entries for async callbacks (Undo, a reorder's reply)
  const regionRef  = useRef(region)
  const entriesRef = useRef(entries)
  useEffect(() => { regionRef.current = region }, [region])
  useEffect(() => { entriesRef.current = entries }, [entries])

  // Signed out there is nothing to fetch (it would only 401): the empty
  // slots lead to sign-in. Answers for an older user / region are dropped.
  useEffect(() => {
    if (authLoading) return
    let cancelled = false
    const snap = { user: userKey, region, attempt, actionError: '', modalSlot: null }
    const request = given ? Promise.resolve(given) : userKey ? axios.get(api.list(region)).then(res => res.data.entries) : Promise.resolve([])
    request
      .then(raw => { if (!cancelled) {
          const now = normaliseEntries(raw, adapter.emptySlot)
          // An open picker stays when only the other slots changed
          const at = (list, pos) => list?.find(e => e.position === pos)?.[idKey]
          setLoaded(s => ({ ...snap, status: 'ready', entries: now, modalSlot: given && s?.user === userKey && s.region === region && at(s.entries, s.modalSlot) === at(now, s.modalSlot) ? s.modalSlot : null }))
        }
      })
      .catch(err => {
        // Never show empty slots for a failed load: editing stays off
        console.error('Top10 load error:', err)
        if (!cancelled) setLoaded({ ...snap, status: 'error', entries: emptyEntries(adapter.emptySlot) })
      })
    return () => { cancelled = true }
  }, [userKey, authLoading, region, attempt, api, adapter, given, idKey])

  useEffect(() => { if (current && status === 'ready') onChange?.(entries) }, [current, status, entries, onChange])

  // Changes to the list on screen, kept only while it is still the list
  // they were made for (the reader may have switched region, or user)
  const patch = useCallback((forUser, forRegion, change) => {
    setLoaded(s => (s && s.user === forUser && s.region === forRegion ? { ...s, ...change(s) } : s))
  }, [])
  const setEntries = (forUser, forRegion, next) => patch(forUser, forRegion, s => ({ entries: typeof next === 'function' ? next(s.entries) : next }))
  // What the server has now. The board may be gone when its answer comes, so
  // the page that gave the list is told here as well
  const settle = (forUser, forRegion, next) => { setEntries(forUser, forRegion, next); onChange?.(next) }
  const setActionError = msg => patch(userKey, region, () => ({ actionError: msg }))

  // A drag in progress is dropped if the section goes away
  useEffect(() => () => dragRef.current?.abort(), [])

  const setRegion = useCallback(r => {
    dragRef.current?.abort()
    setRegionRaw(r)
    try { sessionStorage.setItem(regions.storageKey, r) } catch { /* storage unavailable */ }
  }, [regions])

  const retry = () => setAttempt(a => a + 1)

  // A save answers with the region's whole list; use it as-is. Without one,
  // the saved pick goes into its slot on screen.
  const applySaved = (forUser, forRegion, data, body, slot) => {
    if (Array.isArray(data?.entries)) { settle(forUser, forRegion, normaliseEntries(data.entries, adapter.emptySlot)); return }
    const saved = data?.position === slot && data?.[idKey] ? data : body
    setEntries(forUser, forRegion, es => es.map(e => (e.position === slot ? { ...adapter.emptySlot(slot - 1), ...saved, position: slot } : e)))
  }

  // Another device changed the list since it was read here: nothing was
  // saved, and the answer brings the list as it is now. (Otherwise false.)
  const outdated = (forUser, forRegion, err) => {
    if (err.response?.status !== 409 || !err.response.data?.entries) return false
    applySaved(forUser, forRegion, err.response.data)
    patch(forUser, forRegion, () => ({ actionError: err.response.data.message }))
    return true
  }

  // The toast offers Undo, which puts the same pick back
  const clearSlot = async (pos) => {
    if (!user) { signIn(); return }
    if (status !== 'ready' || reordering) return
    setActionError('')
    const removed = entriesRef.current.find(e => e.position === pos)
    const u = userKey, r = region
    try {
      const { data } = await axios.delete(slotSeen(api.slot(r, pos), removed?.[idKey]))
      if (Array.isArray(data?.entries)) settle(u, r, normaliseEntries(data.entries, adapter.emptySlot))
      else setEntries(u, r, es => es.map(e => (e.position === pos ? adapter.emptySlot(pos - 1) : e)))
      if (removed?.[idKey]) {
        showUndo(labels.removed(removed.title, r), async () => {
          // Back into its own slot, or the first free one if that was filled
          // since. The list comes from the server: the one on screen may be
          // another region's, or still loading.
          const { data: cur } = await axios.get(api.list(r))
          // Put back on another device in the meantime: nothing left to do
          if (cur?.entries?.some(e => e[idKey] === removed[idKey])) { applySaved(u, r, cur); return }
          const slot = undoSlot(normaliseEntries(cur?.entries, adapter.emptySlot), pos, idKey)
          if (!slot) throw new Error('No free Top 10 slot')
          const body = adapter.entryBody(removed, slot)
          const { data: put } = await axios.put(slotSeen(api.slot(r, slot), null), body)
          applySaved(u, r, put, body, slot)
        })
      }
    } catch (err) {
      console.error('Top10 clear error:', err)
      if (!outdated(u, r, err)) patch(u, r, () => ({ actionError: err.response?.data?.message || labels.clearFailed(pos) }))
    }
  }

  const openEdit = (pos) => {
    if (!user) { signIn(); return }
    if (status !== 'ready' || reordering) return
    patch(userKey, region, () => ({ actionError: '', modalSlot: pos }))
  }

  // (only its own: another slot's picker may be open by the time a save answers)
  const closeModal = useCallback(pos => patch(userKey, region, s => ({ modalSlot: s.modalSlot === pos ? null : s.modalSlot })), [patch, userKey, region])

  // Titles already in a different slot: the picker won't take them twice
  const existingIdsForSlot = (pos) =>
    entries.filter(e => e.position !== pos && e[idKey]).map(e => e[idKey])

  // ── Reorder ──
  // Moves slot `from` to `to` at once, then saves; a failed save puts the
  // old order back and says so. Moved with the keyboard, the poster's grip
  // keeps the focus. While a new order saves, further moves wait for it.
  const canMove = !!user && status === 'ready'
  const reorder = async (from, to, byKeys) => {
    if (from === to || to < 0 || to > 9 || !canMove || reordering) return
    const prev  = entriesRef.current
    const order = movedOrder(prev, from, to)
    const byPos = new Map(prev.map(e => [e.position, e]))
    const next  = order.map((p, i) => ({ ...byPos.get(p), position: i + 1 }))
    const movedEntry = prev[from]
    const u = userKey, r = region
    entriesRef.current = next
    patch(u, r, () => ({ entries: next, actionError: '' }))
    setReordering(true)
    setLiveMsg(`${movedEntry?.title || 'Slot'} moved to number ${to + 1}`)
    if (byKeys) {
      requestAnimationFrame(() => {
        const el = sectionRef.current?.querySelector(`[data-t10="${movedEntry[idKey]}-grip"]`)
        el?.focus({ preventScroll: true })
        el?.scrollIntoView?.({ block: 'nearest', inline: 'nearest' })
      })
    }
    try {
      const { data } = await axios.put(api.reorder(r), { order, ids: prev.map(e => e[idKey] ?? null) })
      if (regionRef.current === r && Array.isArray(data?.entries)) settle(u, r, normaliseEntries(data.entries, adapter.emptySlot))
    } catch (err) {
      console.error('Top10 reorder error:', err)
      if (!outdated(u, r, err) && regionRef.current === r) {
        entriesRef.current = prev
        patch(u, r, () => ({ entries: prev, actionError: err.response?.data?.message || labels.reorderFailed }))
        onChange?.(prev)
      }
      setLiveMsg('')
    } finally {
      setReordering(false)
    }
  }

  // Dragging a poster. A mouse starts it by moving a few pixels, so a plain
  // click still opens the title; a finger by holding still (`held`), so the
  // rail still scrolls. `held` runs if that finger then lets go without
  // having moved. Returns whether it began.
  const startDrag = (index, e, held) => {
    if (!canMove || reordering || dragRef.current) return false
    const el = slotEls.current[index]
    const scroller = el?.parentElement
    if (!scroller) return false
    const sRect = scroller.getBoundingClientRect()
    const mids = slotEls.current.slice(0, 10).map(n => {
      const r = n.getBoundingClientRect()
      return r.left - sRect.left + scroller.scrollLeft + r.width / 2
    })
    const w = el.getBoundingClientRect().width + 6
    const d = { index, pointerId: e.pointerId, startX: e.clientX, x: e.clientX, startScroll: scroller.scrollLeft, started: false, far: 0, to: index, raf: 0 }

    const compute = () => {
      const dx  = d.x - d.startX + (scroller.scrollLeft - d.startScroll)
      const mid = mids[index] + dx
      let to = index, best = Infinity
      mids.forEach((m, i) => { const dist = Math.abs(m - mid); if (dist < best) { best = dist; to = i } })
      d.to = to
      setDrag({ from: index, to, dx, w })
    }
    // Near either end of the rail, it scrolls along
    const tick = () => {
      const r = scroller.getBoundingClientRect()
      const edge = 56
      let v = 0
      if (d.x < r.left + edge) v = -Math.ceil((r.left + edge - d.x) / 5)
      else if (d.x > r.right - edge) v = Math.ceil((d.x - (r.right - edge)) / 5)
      if (v) { scroller.scrollLeft += v; compute() }
      d.raf = requestAnimationFrame(tick)
    }
    const begin = () => { d.started = true; compute(); d.raf = requestAnimationFrame(tick) }

    const move = ev => {
      if (ev.pointerId !== d.pointerId) return
      d.x = ev.clientX
      d.far = Math.max(d.far, Math.abs(d.x - d.startX))
      if (!d.started) {
        if (d.far < 6) return
        begin()
      }
      if (ev.cancelable) ev.preventDefault()
      compute()
    }
    const finish = (cancelled, stillDown) => {
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', up)
      window.removeEventListener('pointercancel', cancel)
      window.removeEventListener('keydown', onKey, true)
      cancelAnimationFrame(d.raf)
      dragRef.current = null
      setDrag(null)
      if (!d.started) return
      // The click that ends a drag doesn't open the title
      const swallow = c => { c.preventDefault(); c.stopPropagation() }
      const quiet = () => {
        window.addEventListener('click', swallow, { capture: true, once: true })
        setTimeout(() => window.removeEventListener('click', swallow, { capture: true }), 250)
      }
      if (stillDown) window.addEventListener('pointerup', quiet, { once: true })
      else quiet()
      if (cancelled) return
      if (held && d.far < 8) held()
      else reorder(index, d.to)
    }
    const up     = ev => { if (ev.pointerId === d.pointerId) finish(false) }
    const cancel = ev => { if (ev.pointerId === d.pointerId) finish(true) }
    const onKey  = ev => { if (ev.key === 'Escape' && d.started) { ev.preventDefault(); ev.stopPropagation(); finish(true, true) } }

    d.abort = () => finish(true)
    dragRef.current = d
    window.addEventListener('pointermove', move, { passive: false })
    window.addEventListener('pointerup', up)
    window.addEventListener('pointercancel', cancel)
    window.addEventListener('keydown', onKey, true)
    if (held) begin()
    return true
  }

  // Where each poster sits while one is dragged: the dragged one follows
  // the pointer, the ones it passes step aside
  const dragStyleFor = (i) => {
    if (!drag) return undefined
    const { from, to, dx, w } = drag
    if (i === from) {
      return { transform: `translateX(${dx}px)`, zIndex: 30, transition: 'none', filter: `drop-shadow(0 18px 30px rgba(0,0,0,0.6)) drop-shadow(0 0 18px ${C.gold}33)` }
    }
    let shift = 0
    if (from < to && i > from && i <= to) shift = -w
    if (from > to && i >= to && i < from) shift = w
    return { transform: shift ? `translateX(${shift}px)` : 'none', transition: 'transform .25s cubic-bezier(.16,1,.3,1)' }
  }

  // Region tabs take the header's right side; elsewhere it holds the hint
  const hint = !regions && user && status === 'ready' && entries.some(e => e[idKey])
    ? `${byFinger ? 'Hold' : 'Drag'} a poster to move it`
    : null
  const right = regions
    ? <regions.Tabs region={region} onChange={setRegion} isCompact={isCompact} />
    : hint && <span style={{ fontFamily: FONT.story, fontStyle: 'italic', fontSize: isCompact ? 14 : 15, color: C.textDim }}>{hint}</span>
  const { LoadError } = adapter

  return (
    <section ref={sectionRef} className={`${prefix}-section`}>
      <SectionHeader title={labels.title} rune="ᛏ" isCompact={isCompact} right={right} />
      <div aria-live="polite" style={srOnly}>{liveMsg}</div>
      {actionError && status === 'ready' && (
        <div role="alert" style={{ marginBottom: 6, color: C.red, fontSize: 13, display: 'flex', alignItems: 'center', gap: 8 }}>
          <span aria-hidden="true" style={{ fontFamily: FONT.display }}>ᚾ</span>{actionError}
        </div>
      )}
      {status === 'loading' ? (
        <Top10Skeleton isCompact={isCompact} />
      ) : status === 'error' ? (
        <LoadError region={region} onRetry={retry} isCompact={isCompact} />
      ) : (
        <HorizontalScroll label={labels.title} memoryKey={region ? `${adapter.railMemoryKey}:${region}` : adapter.railMemoryKey}>
          {entries.map((entry, i) => (
            <Top10Card
              // Keyed by title, so a moved poster keeps its open menu and focus
              key={entry[idKey] ? `t${entry[idKey]}` : `e${entry.position}`}
              adapter={adapter} byFinger={byFinger}
              entry={entry} index={i} isCompact={isCompact}
              onEdit={() => openEdit(entry.position)}
              onClear={() => clearSlot(entry.position)}
              onMove={dir => reorder(i, i + dir, true)}
              onDragStart={(e, held) => startDrag(i, e, held)}
              dragStyle={dragStyleFor(i)}
              dragActive={!!drag}
              canMove={canMove}
              busy={reordering}
              slotRef={el => { slotEls.current[i] = el }}
            />
          ))}
        </HorizontalScroll>
      )}
      {modalSlot !== null && (
        <Top10SearchModal
          adapter={adapter}
          position={modalSlot}
          was={entries[modalSlot - 1][idKey]}
          region={region}
          existingIds={existingIdsForSlot(modalSlot)}
          isCompact={isCompact}
          onClose={closeModal}
          onFailed={setActionError}
          onSaved={(data, body, slot) => applySaved(userKey, region, data, body, slot)}
        />
      )}
    </section>
  )
}
