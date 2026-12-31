// The add/edit form's state and actions, the same in every realm: editing,
// status rules, your own cover, platforms, save, delete, and switching to the
// stored entry when adding finds the title in the list already. A realm's own
// entry/useEntryForm.js gives it `source`:
//   api      where entries are saved, e.g. '/api/media/anime'
//   count    'episodes' or 'chapters'
//   facts    entry => { title, year }: what the form shows about the title
//   build    entry => the form's starting values (entry: null for a new one)
//   poster   the catalogue's own cover, if it has one; isPoster(src) says whether `src` is it
//   lookup   form => the query that finds its stored entry
//   tags     your list's entries, whose tags are offered as suggestions
//   store    the realm's list:
//     idOf(entry)        the id to save it under (one added offline may have its real one by now)
//     upsert(entry)      a saved entry goes into the list
//     reload()           the server didn't send the saved entry back
//     removed(id, entry) it was deleted: out of the list, with an Undo
// props: existingEntry (null to add), onClose, onSaved(entry or null),
// onDeleted(id), onFoundExisting(entry).
import { useRef, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import axios from 'axios'
import { useAuth } from '../../context/AuthContext'
import { fieldsToSave } from '../../utils/changedFields'
import { isoDay } from '../../utils/releaseDates'
import { safeCoverUrl } from '../../utils/safeUrl'
import { applyStatus, formError, keepEdits } from './entryRules'

export function useEntryForm({ existingEntry, onClose, onSaved, onDeleted, onFoundExisting }, source) {
  const { api, count, facts, build, poster, isPoster = src => src === poster, lookup, tags, store } = source
  // The entry as the form opened with it: the list may read another device's
  // changes meanwhile. Replaced by the stored one if adding finds the title there.
  const [entry, setEntry] = useState(existingEntry || null)
  const [notice, setNotice] = useState('')
  // Compared with to tell what was changed; a fresher total is in it already
  const [initial, setInitial] = useState(() => build(entry))
  const [form, setForm] = useState(initial)
  const [coverOverride, setCover] = useState('')
  const [coverBroken, setCoverBroken] = useState(false)
  const [platName, setPlatName] = useState('')
  const [platUrl, setPlatUrl] = useState('')
  const [saving, setSaving] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [confirmDelete, setConfirm] = useState(false)
  const [error, setError] = useState('')

  const set = (k, v) => setForm(f => ({ ...f, [k]: v }))
  const setCount = (k, v) => setForm(f => ({ ...f, [count]: { ...f[count], [k]: v === '' ? null : Number(v) } }))
  const again = count === 'chapters' ? 'rereadCount' : 'rewatchCount'

  // A typed cover must be a web address that actually loads an image
  const coverTyped = coverOverride.trim()
  const coverClean = coverTyped ? safeCoverUrl(coverTyped) : null
  const coverSrc = coverTyped ? (coverClean || '') : form.coverImage
  const restoreCover = poster && !isPoster(coverSrc) ? () => { setCover(''); set('coverImage', poster) } : null

  // Every way out (Escape, the backdrop, ×, Cancel, signing in again) asks first
  const mayLeave = () => {
    const dirty = JSON.stringify(form) !== JSON.stringify(initial) || coverTyped || platName.trim() || platUrl.trim()
    return !dirty || window.confirm('Discard your unsaved changes?')
  }
  const requestClose = () => { if (!saving && !deleting && mayLeave()) onClose() }

  // The session can end while the form is open (an expired login, or a
  // sign-out in another tab). The form stays, with what was typed, and says
  // how to get back in.
  const { user, loading: authLoading } = useAuth()
  const signedOut = !authLoading && !user
  const navigate = useNavigate(), location = useLocation()
  const signIn = () => { if (mayLeave()) navigate('/profile', { state: { from: location.pathname + location.search } }) }

  // What a status filled in by itself (see applyStatus). A date you pick is
  // yours: a later status change leaves it alone.
  const auto = useRef({})
  const setStatus = status => setForm(applyStatus(form, status, auto.current, isoDay(), count))
  const setDate = (k, v) => { delete auto.current[k]; set(k, v || null) }

  const typedPlat = () => (platName.trim() ? [{ name: platName.trim(), url: platUrl.trim() }] : [])
  const addPlat = () => {
    const typed = typedPlat()
    if (!typed.length) return
    const platforms = [...(form.platforms || []), ...typed]
    set('platforms', platforms)
    setPlatName(''); setPlatUrl('')
    return platforms
  }
  const removePlat = i => set('platforms', form.platforms.filter((_, at) => at !== i))

  // Adding found the title in the list already (the page's own check must
  // have failed): this becomes the stored entry's form, with what was changed
  // here kept on top. False if it can't be loaded.
  const switchToStored = async typed => {
    const params = lookup(form)
    if (Object.values(params).includes(null)) return false // it would ask for the whole list
    const stored = await axios.get(api, { params }).then(r => r.data?.[0], () => null)
    if (!stored?._id) return false
    const next = build(stored)
    const kept = keepEdits(typed, initial, next)
    auto.current = {}
    setEntry(stored)
    setInitial(next)
    setForm(kept.form)
    setNotice(kept.any || coverTyped
      ? 'This was already in your list — your changes are kept on top of your saved entry. Press Save changes to keep them.'
      : 'This was already in your list — showing your entry.')
    store.upsert(stored)
    onFoundExisting?.(stored)
    return true
  }

  const save = async () => {
    const problem = signedOut ? 'You were signed out — sign in again to save'
      : formError(form, { count, platName, platUrl })
      || (coverTyped && !coverClean ? 'Cover URL must be a web address, like https://…/cover.jpg'
        : coverTyped && coverBroken ? 'That cover URL doesn’t load an image — fix it or clear it' : '')
    if (problem) { setError(problem); return }
    // A platform typed but not yet added is saved too, not silently dropped
    const platforms = addPlat() || form.platforms || []
    setError(''); setSaving(true)
    try {
      const body = { ...form, platforms, coverImage: coverSrc, rating: form.rating ? Number(form.rating) : null }
      delete body.pendingSync // the offline outbox's own mark
      const url = entry && `${api}/${await store.idOf(entry)}`
      const res = url
        ? await axios.put(url, await fieldsToSave(url, body, entry, initial))
        : await axios.post(api, body)
      const saved = res?.data?._id ? res.data : null
      if (saved) store.upsert(saved)
      else store.reload()
      onSaved(saved)
    } catch (err) {
      const switched = !entry && err.response?.status === 409 && await switchToStored({ ...form, platforms })
      if (!switched) setError(err.response?.data?.message || 'Save failed')
      setSaving(false)
    }
  }

  const remove = async () => {
    if (!entry) return
    if (!confirmDelete) { setConfirm(true); return }
    setDeleting(true)
    try {
      const id = await store.idOf(entry)
      // (gone already, from another device: that's what was asked for)
      await axios.delete(`${api}/${id}`).catch(err => { if (err.response?.status !== 404) throw err })
      store.removed(id, entry)
      onDeleted(entry._id)
    } catch {
      setError('Delete failed')
      setDeleting(false)
      setConfirm(false)
    }
  }

  const { title, year } = facts(entry)
  return {
    entry, initial, notice, title, year, form, set, setForm, setStatus, setDate,
    counter: {
      ...form[count], setCurrent: v => setCount('current', v), setTotal: v => setCount('total', v),
      fill: () => setCount('current', form[count].total),
    },
    times: [form[again], v => set(again, v)],
    coverOverride, setCover, coverTyped, coverSrc, setCoverBroken, restoreCover,
    platName, setPlatName, platUrl, setPlatUrl, addPlat, removePlat, tagEntries: tags,
    saving, deleting, confirmDelete, error,
    requestClose, signedOut, signIn, save, remove,
  }
}
