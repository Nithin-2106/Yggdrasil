// client/src/pages/Alfheim/entry/useEntryForm.js
// The entry form's state and actions: editing, status rules, save, delete,
// and switching to the stored entry when adding finds one
import { useState, useCallback, useRef } from 'react'
import { useNavigate, useLocation } from 'react-router-dom'
import axios from 'axios'
import { useAuth } from '../../../context/AuthContext'
import {
  detectAnimeFormat,
  getTitle,
  getYear,
  getCover,
} from '../../../utils/anilistAnimeSearch'
import { upsertEntry, reloadList, removeEntryLocal, restoreEntry, showUndo, resolveId, useAnimeList } from '../listStore'
import { fieldsToSave } from '../../../utils/changedFields'
import { safeCoverUrl } from '../../../utils/safeUrl'
import { API, DISCARD_PROMPT, todayString, buildForm as buildFormFor, applyStatus, formFieldError, keepEdits } from './entryForm'

export function useEntryForm({ animeData, existingEntry: existingProp, onClose, onSaved, onDeleted, onFoundExisting }) {
  // Normally the prop; replaced by the stored entry if adding finds a duplicate
  const [existingEntry, setExistingEntry] = useState(existingProp)
  const [notice, setNotice] = useState('')
  const format = animeData ? detectAnimeFormat(animeData) : (existingEntry?.format ?? null)
  const year   = (animeData && getYear(animeData)) || existingEntry?.year || null
  const cover  = (animeData && getCover(animeData)) || existingEntry?.coverImage || ''
  const title  = (animeData && getTitle(animeData)) || existingEntry?.title || ''

  // The initial form is built once (see buildForm in entryForm.js)
  const buildForm = entry => buildFormFor(entry, animeData, { title, cover, format, year })
  const [initialForm, setInitialForm] = useState(() => buildForm(existingEntry))

  const [form, setForm]             = useState(initialForm)
  // Your own tags across the list, offered as suggestions
  const { entries: listEntries } = useAnimeList()
  const [coverOverride, setCover]   = useState('')
  const [platName, setPlatName]     = useState('')
  const [platUrl, setPlatUrl]       = useState('')
  const [saving, setSaving]         = useState(false)
  const [deleting, setDeleting]     = useState(false)
  const [confirmDelete, setConfirm] = useState(false)
  const [error, setError]           = useState('')

  const set   = (k, v) => setForm((f) => ({ ...f, [k]: v }))
  const setEp = (k, v) => setForm((f) => ({ ...f, episodes: { ...f.episodes, [k]: v === '' ? null : Number(v) } }))
  // A typed cover must be a web address that actually loads an image.
  const [coverBroken, setCoverBroken] = useState(false)
  const coverTyped = coverOverride.trim()
  const coverClean = coverTyped ? safeCoverUrl(coverTyped) : null
  const coverSrc = coverTyped ? (coverClean || '') : form.coverImage

  // Offered when the cover isn't AniList's own
  const original = animeData ? getCover(animeData) : ''
  const restoreCover = original && coverSrc !== original ? () => { setCover(''); set('coverImage', original) } : null

  // Unsaved = the form moved away from its snapshot, or there is typed text
  // (cover URL, platform name/url) that hasn't made it into the form yet.
  const dirty =
    JSON.stringify(form) !== JSON.stringify(initialForm) ||
    !!coverOverride.trim() || !!platName.trim() || !!platUrl.trim()

  // Every close path (Escape, backdrop, ×, Cancel) goes through here.
  // Successful save/delete call onSaved/onDeleted directly and never ask.
  const requestClose = useCallback(() => {
    if (saving || deleting) return
    if (dirty && !window.confirm(DISCARD_PROMPT)) return
    onClose()
  }, [dirty, saving, deleting, onClose])

  // The session can end while the form is open (a 401 elsewhere, or a
  // sign-out in another tab). The form stays, with what was typed, and
  // says why it can't save.
  const { user, loading: authLoading } = useAuth()
  const signedOut = !authLoading && !user
  const navigate  = useNavigate()
  const location  = useLocation()
  const goSignIn  = () => {
    if (dirty && !window.confirm(DISCARD_PROMPT)) return
    navigate('/profile', { state: { from: location.pathname + location.search } })
  }

  // Dates this form filled in by itself (not typed by the user). Switching
  // to another status takes them back out, so trying a status on doesn't
  // leave stray dates behind.
  const autoDates = useRef({})

  // Completed / Watching fill in dates and episodes (see applyStatus)
  const setStatus = (newStatus) => setForm(applyStatus(form, newStatus, autoDates.current, todayString()))
  const setDate = (k, v) => { delete autoDates.current[k]; set(k, v || null) }

  const addPlat = () => {
    if (!platName.trim()) return
    set('platforms', [...(form.platforms || []), { name: platName.trim(), url: platUrl.trim() }])
    setPlatName(''); setPlatUrl('')
  }
  const removePlat = (i) => set('platforms', form.platforms.filter((_, idx) => idx !== i))

  const handleSave = async () => {
    if (signedOut) { setError('You were signed out — sign in again to save'); return }
    const fieldError = formFieldError(form)
    if (fieldError) { setError(fieldError); return }
    // A platform typed but not yet added is saved too, not silently dropped
    let platforms = form.platforms || []
    if (platName.trim()) {
      platforms = [...platforms, { name: platName.trim(), url: platUrl.trim() }]
      setForm((f) => ({ ...f, platforms }))
      setPlatName(''); setPlatUrl('')
    } else if (platUrl.trim()) {
      setError('Give the platform a name, or clear its URL'); return
    }
    if (coverTyped && !coverClean) { setError('Cover URL must be a web address, like https://…/cover.jpg'); return }
    if (coverTyped && coverBroken) { setError('That cover URL doesn’t load an image — fix it or clear it'); return }
    setError(''); setSaving(true)
    try {
      const payload = { ...form, platforms, coverImage: coverSrc, rating: form.rating ? Number(form.rating) : null }
      const url = existingEntry?._id && `${API}/${resolveId(existingEntry)}`
      const res = url
        ? await axios.put(url, await fieldsToSave(url, payload, existingEntry, initialForm))
        : await axios.post(API, payload)
      // Every card, badge and count in the realm follows the saved entry
      if (res?.data?._id) upsertEntry(res.data)
      else reloadList({ quiet: true })
      onSaved(res?.data)
    } catch (err) {
      if (!existingEntry?._id && err.response?.status === 409 && await switchToStored({ ...form, platforms })) return
      setError(err.response?.data?.message || 'Save failed')
      setSaving(false)
    }
  }

  // Adding found the title already in the list (the page's own check must
  // have failed): load the stored entry and turn this into its edit form,
  // with what was changed here kept on top.
  // Returns false if it can't be loaded, so the caller shows the error.
  const switchToStored = async typed => {
    const id = form.anilistId ?? animeData?.id
    if (id == null) return false
    try {
      const r = await axios.get(API, { params: { anilistId: id } })
      const stored = r.data?.[0]
      if (!stored?._id) return false
      const next = buildForm(stored)
      const kept = keepEdits(typed, initialForm, next)
      autoDates.current = {}
      setExistingEntry(stored)
      upsertEntry(stored)
      setInitialForm(next)
      setForm(kept.form)
      setConfirm(false)
      setError('')
      setNotice(kept.any || coverTyped
        ? 'This was already in your list — your changes are kept on top of your saved entry. Press Save changes to keep them.'
        : 'This was already in your list — showing your entry.')
      setSaving(false)
      onFoundExisting?.(stored)
      return true
    } catch {
      return false
    }
  }

  const handleDelete = async () => {
    if (!existingEntry?._id) return
    if (!confirmDelete) { setConfirm(true); return }
    setDeleting(true)
    try {
      const id = resolveId(existingEntry)
      // (gone already, from another device: that's what was asked for)
      await axios.delete(`${API}/${id}`).catch(err => { if (err.response?.status !== 404) throw err })
      // The shared list's copy is the freshest (a quick status change may
      // have happened since this form opened); Undo puts that back
      const removed = removeEntryLocal(id) || existingEntry
      const name = removed.title || title
      showUndo(`Removed “${name}”`, () => restoreEntry(removed))
      onDeleted(existingEntry._id)
    } catch {
      setError('Delete failed')
      setDeleting(false)
      setConfirm(false)
    }
  }

  return {
    entry: existingEntry, notice, title, year, form, set, setStatus, setDate,
    counter: {
      ...form.episodes, setCurrent: v => setEp('current', v), setTotal: v => setEp('total', v),
      fill: () => setEp('current', form.episodes.total),
    },
    times: [form.rewatchCount, v => set('rewatchCount', v)],
    coverOverride, setCover, coverTyped, coverSrc, setCoverBroken, restoreCover,
    platName, setPlatName, platUrl, setPlatUrl, addPlat, removePlat, tagEntries: listEntries,
    saving, deleting, confirmDelete, error,
    requestClose, signedOut, signIn: goSignIn, save: handleSave, remove: handleDelete,
  }
}
