// The entry form's state and actions: editing, status rules, save, delete,
// and switching to the stored entry when adding finds one
import { useState, useRef } from 'react'
import axios from 'axios'
import { useNavigate, useLocation } from 'react-router-dom'
import { useAuth } from '../../../context/AuthContext'
import { detectMangaType, detectMangaFormat, getTitle, getYear, getCover } from '../../../utils/anilistSearch'
import { safeCoverUrl } from '../../../utils/safeUrl'
import { fieldsToSave } from '../../../utils/changedFields'
import { upsertCachedEntry, removeCachedEntry, resolveEntryId, liveCachedEntry, useCachedList } from '../listCache'
import { announceRemoved } from '../listActions'
import { EDITABLE, same, formError, withStatus, buildInitialForm } from './entryForm'

const API = '/api/media/manga'

export function useEntryForm({ mangaData = null, existingEntry, onClose, onSaved, onDeleted, onFoundExisting }) {
  // The entry being edited. Starts as the one passed in, and is swapped for
  // the stored one if "Add" turns out to be a duplicate (409).
  const [entry, setEntry] = useState(existingEntry || null)
  const [note,  setNote]  = useState('')
  // Without AniList data (no link, or AniList unreachable) the entry itself
  // supplies everything the form shows.
  const type   = mangaData ? detectMangaType(mangaData)   : (entry?.type || 'Manga')
  const format = mangaData ? detectMangaFormat(mangaData) : (entry?.format ?? null)
  const year   = mangaData ? getYear(mangaData)           : (entry?.year ?? null)
  const cover  = mangaData ? getCover(mangaData)          : (entry?.coverImage || '')
  const title  = mangaData ? getTitle(mangaData)          : (entry?.title || '')
  // The session can end while the form is open (an expired login, or a
  // sign-out in another tab). The form stays, with the reader's edits, and
  // says how to get back in.
  const { user, loading: authLoading } = useAuth()
  const signedOut = !user && !authLoading
  const navigate  = useNavigate()
  const location  = useLocation()
  const signInAgain = () => {
    if (isDirty() && !window.confirm('Discard your unsaved changes?')) return
    navigate('/profile', { state: { from: location.pathname + location.search } })
  }
  // The reader's own tags are offered as suggestions in the tag box
  const listEntries = useCachedList(user)

  // For an existing entry, a fresh AniList total replaces the stored one
  // (see buildInitialForm)
  const buildInitial = (from = existingEntry) => buildInitialForm(from, mangaData, { title, cover, type, format, year })

  // The dirty-check snapshot is taken after the fresh total is applied,
  // so that change alone never triggers the unsaved-changes prompt.
  const [initial, setInitial]       = useState(() => buildInitial())
  const [form, setForm]             = useState(initial)
  const [coverOverride, setCover]   = useState('')
  const [platName, setPlatName]     = useState('')
  const [platUrl, setPlatUrl]       = useState('')
  const [saving, setSaving]         = useState(false)
  const [deleting, setDeleting]     = useState(false)
  const [confirmDelete, setConfirm] = useState(false)
  const [error, setError]           = useState('')

  const set   = (k, v) => setForm((f) => ({ ...f, [k]: v }))
  const setCh = (k, v) => setForm((f) => ({ ...f, chapters: { ...f.chapters, [k]: v === '' ? null : Number(v) } }))
  // A typed cover must be a web address that actually loads an image.
  const [coverBroken, setCoverBroken] = useState(false)
  const coverTyped = coverOverride.trim()
  const coverClean = coverTyped ? safeCoverUrl(coverTyped) : null
  const coverSrc = coverTyped ? (coverClean || '') : form.coverImage
  // Offered when the cover isn't AniList's own
  const original = mangaData ? getCover(mangaData) : ''
  const restoreCover = original && coverSrc !== original ? () => { setCover(''); set('coverImage', original) } : null

  const isDirty = () =>
    JSON.stringify(form) !== JSON.stringify(initial) ||
    !!coverOverride.trim() || !!platName.trim() || !!platUrl.trim()

  // Every close path (Escape, backdrop, close button, Cancel) comes here
  const requestClose = () => {
    if (saving || deleting) return
    if (isDirty() && !window.confirm('Discard your unsaved changes?')) return
    onClose()
  }

  // Completed / Reading fill in progress and dates (see withStatus)
  const autoFilled = useRef({})
  const setStatus = (newStatus) => setForm(withStatus(form, newStatus, undefined, autoFilled.current))

  // A date the reader picks is theirs: a later status change leaves it alone
  const setDate = (k, v) => { delete autoFilled.current[k]; set(k, v || null) }

  const addPlat = () => {
    if (!platName.trim()) return
    set('platforms', [...(form.platforms || []), { name: platName.trim(), url: platUrl.trim() }])
    setPlatName(''); setPlatUrl('')
  }
  const removePlat = (i) => set('platforms', form.platforms.filter((_, idx) => idx !== i))

  const handleSave = async () => {
    const problem = formError(form)
    if (problem) { setError(problem); return }
    if (!platName.trim() && platUrl.trim()) { setError('Give the platform a name, or clear its URL'); return }
    // A platform typed but not yet added is saved rather than dropped
    const pendingPlat = platName.trim()
      ? [{ name: platName.trim(), url: platUrl.trim() }]
      : []
    const platforms = [...(form.platforms || []), ...pendingPlat]
    if (pendingPlat.length) { set('platforms', platforms); setPlatName(''); setPlatUrl('') }

    if (coverTyped && !coverClean) { setError('Cover URL must be a web address, like https://…/cover.jpg'); return }
    if (coverTyped && coverBroken) { setError('That cover URL doesn’t load an image — fix it or clear it'); return }
    setError(''); setSaving(true)
    try {
      const payload = { ...form, platforms, coverImage: coverSrc, rating: form.rating ? Number(form.rating) : null }
      // An entry added offline may have its real id by now
      const id = entry?._id ? await resolveEntryId(entry) : null
      delete payload.pendingSync
      const res = id
        ? await axios.put(`${API}/${id}`, await fieldsToSave(`${API}/${id}`, payload, entry, initial))
        : await axios.post(API, payload)
      upsertCachedEntry(res?.data)
      onSaved(res?.data)
    } catch (err) {
      // Already in the list (the "is it in my list?" check failed earlier):
      // load the stored entry and switch to editing it, keeping whatever the
      // reader changed in this form on top of it (and the typed cover URL
      // and platform), so pressing Save changes keeps their edits.
      if (err.response?.status === 409 && !entry?._id && form.anilistId != null) {
        try {
          const r = await axios.get(API, { params: { anilistId: form.anilistId } })
          const found = r.data?.[0]
          if (found?._id) {
            const stored = buildInitial(found)
            const merged = { ...stored }
            const typed = { ...form, platforms }
            const kept = EDITABLE.filter(k => !same(typed[k], initial[k]))
            kept.forEach(k => { merged[k] = typed[k] })
            setEntry(found)
            setInitial(stored)
            setForm(merged)
            setNote(kept.length || coverOverride.trim()
              ? 'This was already in your list — your changes are kept on top of your saved entry. Press Save changes to keep them.'
              : 'This was already in your list — showing your entry.')
            setSaving(false)
            upsertCachedEntry(found)
            onFoundExisting?.(found)
            return
          }
        } catch { /* fall through to the server's message */ }
      }
      setError(err.response?.data?.message || 'Save failed')
      setSaving(false)
    }
  }

  const handleDelete = async () => {
    if (!entry?._id) return
    if (!confirmDelete) { setConfirm(true); return }
    setDeleting(true)
    try {
      const id = await resolveEntryId(entry)
      const latest = liveCachedEntry(entry)
      // (gone already, from another device: that's what was asked for)
      await axios.delete(`${API}/${id}`).catch(err => { if (err.response?.status !== 404) throw err })
      removeCachedEntry(id)
      if (id !== entry._id) removeCachedEntry(entry._id)
      // "Removed “X” — Undo": Undo posts the old entry back
      announceRemoved(latest)
      onDeleted(entry._id)
    } catch {
      setError('Delete failed')
      setDeleting(false)
      setConfirm(false)
    }
  }

  return {
    entry, notice: note, title, year, form, set, setStatus, setDate,
    counter: {
      ...form.chapters, setCurrent: v => setCh('current', v), setTotal: v => setCh('total', v),
      fill: () => setCh('current', form.chapters.total),
    },
    times: [form.rereadCount, v => set('rereadCount', v)],
    coverOverride, setCover, coverTyped, coverSrc, setCoverBroken, restoreCover,
    platName, setPlatName, platUrl, setPlatUrl, addPlat, removePlat, tagEntries: listEntries,
    saving, deleting, confirmDelete, error,
    requestClose, signedOut, signIn: signInAgain, save: handleSave, remove: handleDelete,
  }
}
