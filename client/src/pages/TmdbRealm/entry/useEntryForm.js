// The add/edit form's state and actions: fields, season and status rules,
// the cover override, platforms, the dirty check, save and delete.
import { useState, useMemo, useRef, useCallback, useEffect } from 'react'
import { useNavigate, useLocation } from 'react-router-dom'
import axios from 'axios'
import { useAuth } from '../../../context/AuthContext'
import { fieldsToSave } from '../../../utils/changedFields'
import { isoDay } from '../../../utils/releaseDates'
import { IMG_BASE, normKind } from '../entryShared'
import { safeCoverUrl } from '../../../utils/safeUrl'
import { fetchTvSlim } from '../../../utils/tmdbSearch'
import { useMyList } from '../myListStore'
import { initialEntryForm, applyStatus, applySeason, formError, keepEdits, realSeasons } from './entryForm'
import { useRealm } from '../realmContext'

export function useEntryForm({ tmdbData, existingEntry: existingProp, kind, onConflict, onClose, onSaved, onDeleted }) {
  const { API, detectType, hasOrigin } = useRealm()
  const tmdb   = tmdbData || null
  const myList = useMyList()
  // Normally the prop; replaced by the stored entry if adding finds a duplicate
  const [found, setFound] = useState(null)
  const existingEntry = found ? myList.resolve(found) : existingProp
  // As the form opened with it: the list may read another device's changes meanwhile
  const [opened, setOpened] = useState(existingProp)
  const [notice, setNotice] = useState('')
  const entryKind = normKind(kind ?? existingEntry?.tmdbKind)
  const isFilm = entryKind === 'movie'
  // The realm's type is an origin (stored beside the format) or the format
  const detected = tmdb ? detectType(tmdb) : null
  const type   = hasOrigin ? detected || existingEntry?.type || 'Kdrama' : undefined
  const format = hasOrigin ? undefined : detected || undefined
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
  const seasonList = useMemo(() => realSeasons(tmdbSeasons || fetchedSeasons), [tmdbSeasons, fetchedSeasons])
  const multiSeason = !isFilm && seasonList.length > 1

  // Built once (see initialEntryForm for the episode-total fix)
  const build = entry => initialEntryForm({ existingEntry: entry, tmdb, tmdbSeasons, isFilm, entryKind, title, poster, type, format, year })
  const [initialForm, setInitialForm] = useState(() => build(existingEntry))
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
  // Season n (null = the whole show): the total becomes that season's episode
  // count and watched resets to 0, unless it was typed (see applySeason).
  const pickSeason = (n) => {
    setForm(f => applySeason(f, n, seasonList, tmdb?.number_of_episodes, typedCurrent.current,
      { season: initialForm.season?.current ?? null, current: initialForm.episodes?.current ?? 0 }))
  }
  // A typed cover must be a web address that actually loads an image.
  const [coverBroken, setCoverBroken] = useState(false)
  const coverTyped = coverOverride.trim()
  const coverClean = coverTyped ? safeCoverUrl(coverTyped) : null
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
    if (saving || deleting) return
    if (isDirty && !window.confirm('Discard your unsaved changes?')) return
    onClose()
  }, [isDirty, saving, deleting, onClose])

  // The session can end while the form is open (a 401 elsewhere signs the
  // user out). The form stays as typed; this offers a way back in.
  const { user, loading: authLoading } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const signIn = () => {
    if (isDirty && !window.confirm('Discard your unsaved changes?')) return
    navigate('/profile', { state: { from: location.pathname + location.search } })
  }

  // What a status filled in by itself (see applyStatus)
  const autoFilled = useRef({})
  // A date you pick yourself is yours: changing the status leaves it alone
  const setDate = (key, value) => { delete autoFilled.current[key]; set(key, value || null) }
  const setStatus = (newStatus) => setForm(applyStatus(form, newStatus, autoFilled.current, isoDay()))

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
      const url = existingEntry?._id && `${API}/${existingEntry._id}`
      const res = url
        ? await axios.put(url, await fieldsToSave(url, payload, opened || existingEntry, initialForm))
        : await axios.post(API, payload)
      const saved = res?.data && res.data._id ? res.data : null
      if (saved) myList.upsert(saved)
      else myList.reload()
      onSaved(saved)
    } catch (err) {
      // Already in the list: switch to editing the stored entry, with what
      // was changed in this form kept on top of it
      if (err.response?.status === 409 && !existingEntry?._id && onConflict) {
        try {
          const entry = await onConflict()
          if (entry) {
            const stored = build(entry)
            const kept = keepEdits({ ...form, platforms }, initialForm, stored)
            autoFilled.current = {}
            setFound(entry); setOpened(entry)
            setInitialForm(stored)
            setForm(kept.form)
            setNotice(kept.any || coverTyped
              ? 'This was already in your list — your changes are kept on top of your saved entry. Press Save changes to keep them.'
              : 'This was already in your list — showing your entry.')
            setSaving(false)
            return
          }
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
      // (gone already, from another device: that's what was asked for)
      await axios.delete(`${API}/${existingEntry._id}`).catch(err => { if (err.response?.status !== 404) throw err })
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
    entry: existingEntry, notice, title, year, form, set, setStatus, setDate,
    counter: isFilm ? null : {
      ...form.episodes, setCurrent: v => { typedCurrent.current = true; setEp('current', v) }, setTotal: v => setEp('total', v),
      fill: () => setEp('current', form.episodes.total),
    },
    seasonList: multiSeason ? seasonList : [], pickSeason,
    times: [form.rewatchCount, v => set('rewatchCount', v)],
    coverOverride, setCover, coverTyped, coverSrc, setCoverBroken, restoreCover: canRestorePoster ? restoreTmdbPoster : null,
    platName, setPlatName, platUrl, setPlatUrl, addPlat, removePlat, tagEntries: myList.entries,
    saving, deleting, confirmDelete, error,
    requestClose, signedOut: !authLoading && !user, signIn, save: handleSave, remove: handleDelete,
  }
}
