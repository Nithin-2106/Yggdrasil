// client/src/pages/Midgard/info/useInfoPage.js
// The Info page's data: the TMDB title (with its extras), the user's own
// entry, and the add/edit modal and trailer toggle that act on them.
import { useState, useEffect, useCallback, useRef } from 'react'
import axios from 'axios'
import { useNavigate, useLocation } from 'react-router-dom'
import { useAuth } from '../../../context/AuthContext'
import { API } from '../entryShared'
import { useMyList } from '../myListStore'
import { usePageTitle } from '../../../hooks/usePageTitle'
import { fetchTitle, fetchOriginalOverview, ORIGINAL_SYNOPSIS_LANGS } from './infoData'
import { reducedMotion } from '../useInView'

export function useInfoPage({ tmdbId, kind, validId }) {
  const myList = useMyList()
  const navigate = useNavigate()
  const location = useLocation()
  const signIn = () => navigate('/profile', { state: { from: location.pathname + location.search } })
  const { user, loading: authLoading } = useAuth()
  const trailerSectionRef = useRef(null)

  const [data, setData]         = useState(null)
  const [credits, setCredits]   = useState(null)
  const [images, setImages]     = useState(null)
  const [videos, setVideos]     = useState(null)
  const [keywords, setKeywords] = useState([])
  const [existing, setExisting] = useState(null)
  const [loading, setLoading]   = useState(true)
  const [showModal,    setShowModal]    = useState(false)
  // The entry the modal was opened for. Captured on open so the modal keeps
  // its form (and its key) if the session ends mid-edit and myEntry drops
  // to null.
  const [modalEntry,   setModalEntry]   = useState(null)
  const [showTrailers, setShowTrailers] = useState(false)
  const [attempt, setAttempt]   = useState(0)
  // { text, lang } when the English overview is empty
  const [origSynopsis, setOrigSynopsis] = useState(null)
  // The signed-in user whose list was last checked for this drama. Until
  // that check finishes the list button shows a neutral placeholder rather
  // than flashing "Add to My List" (signed out: no check, Add right away).
  const [checkedFor, setCheckedFor] = useState(undefined)
  // The check itself failed: not the same as "not in your list"
  const [checkFailed, setCheckFailed] = useState(false)

  usePageTitle(data ? `${data.name || data.original_name} · Midgard` : 'Midgard')

  // Re-reads the user's entry after a modal save that didn't return it.
  // Skips the list lookup entirely when nobody is signed in.
  const fetchExisting = useCallback(async (tmdbIdToMatch) => {
    if (!user) return
    try {
      const r = await axios.get(API, { params: { tmdbId: tmdbIdToMatch, tmdbKind: kind } })
      setExisting(Array.isArray(r.data) ? (r.data[0] ?? null) : null)
      setCheckFailed(false)
    } catch {
      setCheckFailed(true)
    }
    setCheckedFor(user)
  }, [user, kind])

  // The user's own entry, looked up by the TMDB id from the URL alongside
  // the TMDB request (not after it). Waits for auth to settle, so a reload
  // doesn't first look up "nobody" and flash the Add button. If TMDB is down
  // it still finds the entry, so it can be edited or deleted from the
  // failure screen.
  useEffect(() => {
    if (!validId || authLoading || !user) return
    let cancelled = false
    axios.get(API, { params: { tmdbId: Number(tmdbId) || tmdbId, tmdbKind: kind } })
      .then(r => { if (!cancelled) { setExisting(Array.isArray(r.data) ? (r.data[0] ?? null) : null); setCheckFailed(false) } })
      .catch(() => { if (!cancelled) setCheckFailed(true) })
      .finally(() => { if (!cancelled) setCheckedFor(user) })
    return () => { cancelled = true }
  }, [tmdbId, kind, validId, authLoading, user, attempt])

  // The shell keys this page by id, so a new drama always remounts with
  // fresh state — no manual reset needed here.
  useEffect(() => {
    if (!validId) return
    let cancelled = false
    // (Scroll position is handled by the shell: top on a new page, restored on Back.)

    fetchTitle(kind, tmdbId)
      .then(d => {
        if (cancelled) return
        setData(d)
        setCredits(d.credits || null)
        setImages(d.images || null)
        setVideos(d.videos || null)
        setKeywords((d.keywords?.results || []).slice(0, 20))
        const lang = ORIGINAL_SYNOPSIS_LANGS[(d.original_language || '').toLowerCase()]
        if (!(d.overview || '').trim() && lang) {
          fetchOriginalOverview(d.id, lang, kind)
            .then(text => { if (!cancelled && text) setOrigSynopsis({ text, lang }) })
            .catch(() => { /* no synopsis either way */ })
        }
      })
      .catch(err => {
        if (cancelled) return
        console.error('InfoPage fetch error:', err)
      })
      .finally(() => { if (!cancelled) setLoading(false) })

    return () => { cancelled = true }
  }, [tmdbId, kind, validId, attempt])

  // Signed out: nothing to check. Signed in: wait for this user's lookup
  // (or the realm's shared list, once that has loaded).
  const entryKnown = !authLoading && (!user || checkedFor === user || myList.ready)
  // The shared list wins once loaded, so quick changes, deletes and Undo
  // elsewhere show here too. Signing out drops the entry from view.
  const myEntry = !user ? null : myList.ready ? myList.find(kind, tmdbId) : existing

  const lookupFailed = !!user && checkFailed && !myList.ready && !existing
  const retryLookup = () => { myList.retry(); fetchExisting(Number(tmdbId) || tmdbId) }

  const retry = () => { setLoading(true); setAttempt(a => a + 1) }

  const openModal  = () => { setModalEntry(myEntry); setShowModal(true) }
  const closeModal = useCallback(() => setShowModal(false), [])

  // Adding a title that's already in the list (409): the form asks for the
  // stored entry, to edit that instead of failing.
  const handleConflict = async () => {
    const r = await axios.get(API, { params: { tmdbId: data?.id ?? tmdbId, tmdbKind: kind } })
    const entry = Array.isArray(r.data) ? (r.data[0] ?? null) : null
    if (!entry) return null
    setExisting(entry)
    myList.upsert(entry)
    return entry
  }

  const toggleTrailers = () => {
    const next = !showTrailers
    setShowTrailers(next)
    if (next) {
      setTimeout(() => {
        trailerSectionRef.current?.scrollIntoView({ behavior: reducedMotion() ? 'auto' : 'smooth', block: 'start' })
      }, 60)
    }
  }

  // After a save, use the entry the API sent back (or look it up again)
  const handleSaved = (saved, matchId) => {
    setShowModal(false)
    if (saved) setExisting(saved)
    else fetchExisting(Number(matchId) || matchId)
  }
  const handleDeleted = () => { setShowModal(false); setExisting(null) }

  return {
    myList, user, signIn, trailerSectionRef,
    data, credits, images, videos, keywords, loading, origSynopsis,
    entryKnown, myEntry, retry, lookupFailed, retryLookup,
    showModal, modalEntry, openModal, closeModal, handleConflict, handleSaved, handleDeleted,
    showTrailers, toggleTrailers,
  }
}
