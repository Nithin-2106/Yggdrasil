// client/src/pages/Midgard/entry/useEntryForm.js
// The add/edit form's state and actions: fields, season and status rules,
// the cover override, platforms, the dirty check, save and delete.
import { useState, useMemo, useRef, useCallback, useEffect } from 'react'
import axios from 'axios'
import { API, detectType, todayInputDate, normKind } from '../entryShared'
import { safeHttpUrl } from '../../../utils/safeUrl'
import { fetchTvSlim } from '../../../utils/tmdbSearch'
import { useMyList } from '../myListStore'
import { IMG_BASE, initialEntryForm, applyStatus, applySeason, formError } from './entryForm'

export function useEntryForm({ tmdbData, existingEntry, kind, onConflict, onClose, onSaved, onDeleted }) {
  const tmdb   = tmdbData || null
  const entryKind = normKind(kind ?? existingEntry?.tmdbKind)
  const isFilm = entryKind === 'movie'
  const myList = useMyList()
  const type   = tmdb ? detectType(tmdb) : (existingEntry?.type || 'Kdrama')
  const year   = tmdb?.first_air_date ? tmdb.first_air_date.split('-')[0] : (existingEntry?.year ? String(existingEntry.year) : null)
  // TMDB's own poster (when TMDB data is available), to restore after a custom cover
  const tmdbPoster = tmdb?.poster_path ? `${IMG_BASE}/w500${tmdb.poster_path}` : ''
  const poster = tmdbPoster || (existingEntry?.coverImage || '')
  const title  = tmdb ? (tmdb.name || tmdb.original_name || '') : (existingEntry?.title || '')

  // The show's real seasons (season 0 = specials is left out), from the Info
  // page's TMDB data, or fetched here when the editor opens from a list.
  const [fetchedSeasons, setFetchedSeasons] = useState(null)
  const tmdbSeasons = Array.isArray(tmdb?.seasons) ? tmdb.seasons : null
  const lookupId = !isFilm && !tmdbSeasons ? (existingEntry?.tmdbId ?? null) : null
  useEffect(() => {
    if (lookupId == null) return
    let cancelled = false
    fetchTvSlim(lookupId)
      .then(d => { if (!cancelled) setFetchedSeasons(d.seasons || []) })
      .catch(() => { /* no season picker without TMDB */ })
    return () => { cancelled = true }
  }, [lookupId])
  const seasonList = useMemo(() => (
    (tmdbSeasons || fetchedSeasons || [])
      .filter(s => s.season_number > 0)
      .sort((a, b) => a.season_number - b.season_number)
  ), [tmdbSeasons, fetchedSeasons])
  const multiSeason = !isFilm && seasonList.length > 1

  // Built once (see initialEntryForm for the episode-total fix)
  const [initialForm] = useState(() => initialEntryForm({ existingEntry, tmdb, tmdbSeasons, isFilm, entryKind, title, poster, type, year }))
  // Dirty-check snapshot, taken after the total fix above so that alone
  // doesn't count as an unsaved change.
  const initialSnapshot = useMemo(() => JSON.stringify(initialForm), [initialForm])

  const [form, setForm]             = useState(initialForm)
  const [coverOverride, setCover]   = useState('')
  const [platName, setPlatName]     = useState('')
  const [platUrl, setPlatUrl]       = useState('')
  const [saving, setSaving]         = useState(false)
  const [deleting, setDeleting]     = useState(false)
  const [confirmDelete, setConfirm] = useState(false)
  const [error, setError]           = useState('')

  const set   = (k, v) => setForm((f) => ({ ...f, [k]: v }))
  const setEp = (k, v) => setForm((f) => ({ ...f, episodes: { ...f.episodes, [k]: v === '' ? null : Number(v) } }))
  // Whether episodes watched was typed in this session (a season change keeps it then)
  const typedCurrent = useRef(false)
  const markCurrentTyped = () => { typedCurrent.current = true }
  // Season n (null = the whole show): the total becomes that season's episode
  // count and watched resets to 0, unless it was typed.
  const pickSeason = (n) => {
    setForm(f => applySeason(f, n, seasonList, tmdb?.number_of_episodes, typedCurrent.current))
  }
  // A typed cover must be a web address that actually loads an image.
  const [coverBroken, setCoverBroken] = useState(false)
  const coverTyped = coverOverride.trim()
  const coverClean = coverTyped ? safeHttpUrl(coverTyped) : null
  const coverSrc = coverTyped ? (coverClean || '') : form.coverImage
  // Offered when the cover isn't TMDB's poster (at any size)
  const canRestorePoster = !!tmdbPoster && !(coverSrc || '').endsWith(tmdb.poster_path)
  const restoreTmdbPoster = () => { setCover(''); set('coverImage', tmdbPoster) }

  const isDirty = JSON.stringify(form) !== initialSnapshot
    || coverOverride.trim() !== ''
    || platName.trim() !== ''
    || platUrl.trim() !== ''

  // Every close path (Escape, backdrop, ×, Cancel) goes through here.
  const requestClose = useCallback(() => {
    if (isDirty && !window.confirm('Discard your unsaved changes?')) return
    onClose()
  }, [isDirty, onClose])

  // What Completed filled in, and what was there before, so tapping it by
  // mistake and then another status puts the old values back.
  const completedFill = useRef(null)

  // See applyStatus for what each status fills in or restores
  const setStatus = (newStatus) => {
    const change = applyStatus(form, newStatus, completedFill.current, todayInputDate())
    if (!change) return
    completedFill.current = change.fill
    setForm(change.next)
  }

  const addPlat = () => {
    if (!platName.trim()) return
    set('platforms', [...(form.platforms || []), { name: platName.trim(), url: platUrl.trim() }])
    setPlatName(''); setPlatUrl('')
  }
  const removePlat = (i) => set('platforms', form.platforms.filter((_, idx) => idx !== i))

  const handleSave = async () => {
    const invalid = formError(form, platName, platUrl)
    if (invalid) { setError(invalid); return }

    // A platform typed but not yet added is saved too, not silently dropped.
    let platforms = form.platforms || []
    if (platName.trim()) {
      platforms = [...platforms, { name: platName.trim(), url: platUrl.trim() }]
      setForm(f => ({ ...f, platforms }))
      setPlatName(''); setPlatUrl('')
    }

    if (coverTyped && !coverClean) { setError('Cover URL must be a web address, like https://…/cover.jpg'); return }
    if (coverTyped && coverBroken) { setError('That cover URL doesn’t load an image — fix it or clear it'); return }
    setError(''); setSaving(true)
    try {
      const payload = { ...form, platforms, coverImage: coverSrc, rating: form.rating ? Number(form.rating) : null }
      // The offline outbox's own marker isn't part of the entry
      delete payload.pendingSync
      const res = existingEntry?._id
        ? await axios.put(`${API}/${existingEntry._id}`, payload)
        : await axios.post(API, payload)
      const saved = res?.data && res.data._id ? res.data : null
      if (saved) myList.upsert(saved)
      else myList.reload()
      onSaved(saved)
    } catch (err) {
      // Already in the list: let the page switch to the stored entry
      if (err.response?.status === 409 && !existingEntry?._id && onConflict) {
        try {
          if (await onConflict()) return
        } catch { /* fall through to the error below */ }
      }
      setError(err.response?.data?.message || 'Save failed')
      setSaving(false)
    }
  }

  const handleDelete = async () => {
    if (!existingEntry?._id) return
    if (!confirmDelete) { setConfirm(true); return }
    setDeleting(true)
    try {
      await axios.delete(`${API}/${existingEntry._id}`)
      myList.removeLocal(existingEntry._id)
      myList.announceRemoval(existingEntry)
      onDeleted()
    } catch {
      setError('Delete failed')
      setDeleting(false)
      setConfirm(false)
    }
  }

  return {
    myList, isFilm, title, year,
    form, set, setEp, markCurrentTyped, seasonList, multiSeason, pickSeason, setStatus,
    coverOverride, setCover, coverTyped, coverSrc, setCoverBroken, canRestorePoster, restoreTmdbPoster,
    platName, setPlatName, platUrl, setPlatUrl, addPlat, removePlat,
    saving, deleting, confirmDelete, error,
    requestClose, handleSave, handleDelete,
  }
}
