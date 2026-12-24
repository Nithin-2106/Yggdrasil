// The add/edit form for a list entry. Works with fresh AniList data
// (mangaData) or without it (mangaData = null), in which case it falls back
// to the stored entry's own title, cover, type and total.
// The parts live in ./entry/.
import { useState, useId, useRef } from 'react'
import axios from 'axios'
import { useNavigate, useLocation } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'
import {
  detectMangaType,
  detectMangaFormat,
  getTitle,
  getYear,
  getCover,
} from '../../utils/anilistSearch'
import { C, FONT } from './theme'
import { upsertCachedEntry, removeCachedEntry, resolveEntryId, useCachedList } from './listCache'
import { announceRemoved } from './listActions'
import { safeHttpUrl } from '../../utils/safeUrl'
import { EDITABLE, same, formError, withStatus, buildInitialForm } from './entry/entryForm'
import { useModalDialog } from './entry/useModalDialog'
import EntryHeader from './entry/EntryHeader'
import EntryCover from './entry/EntryCover'
import EntryFields from './entry/EntryFields'
import EntryFooter from './entry/EntryFooter'

const API = '/api/media/manga'

// ── Add/Edit modal ────────────────────────────────────────────────────────────
export default function EntryModal({ mangaData = null, existingEntry, onClose, onSaved, onDeleted, onFoundExisting, isCompact }) {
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
  const uid    = useId()
  const fid    = name => `${uid}-${name}`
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
  const [focusedField, setFocused]  = useState('')
  const downOnBackdrop = useRef(false)

  const set   = (k, v) => setForm((f) => ({ ...f, [k]: v }))
  const setCh = (k, v) => setForm((f) => ({ ...f, chapters: { ...f.chapters, [k]: v === '' ? null : Number(v) } }))
  // A typed cover must be a web address that actually loads an image.
  const [coverBroken, setCoverBroken] = useState(false)
  const coverTyped = coverOverride.trim()
  const coverClean = coverTyped ? safeHttpUrl(coverTyped) : null
  const coverSrc = coverTyped ? (coverClean || '') : form.coverImage

  const isDirty = () =>
    JSON.stringify(form) !== JSON.stringify(initial) ||
    !!coverOverride.trim() || !!platName.trim() || !!platUrl.trim()

  // Every close path (Escape, backdrop, close button, Cancel) comes here
  const requestClose = () => {
    if (saving || deleting) return
    if (isDirty() && !window.confirm('Discard your unsaved changes?')) return
    onClose()
  }

  const dialogRef = useModalDialog(requestClose)

  // Completed / Reading fill in progress and dates (see withStatus)
  const autoFilled = useRef({})
  const setStatus = (newStatus) => setForm(withStatus(form, newStatus, undefined, autoFilled.current))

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
        ? await axios.put(`${API}/${id}`, payload)
        : await axios.post(API, payload)
      upsertCachedEntry(res?.data)
      onSaved(res?.data)
    } catch (err) {
      // Already in the list (the "is it in my list?" check failed earlier):
      // load the stored entry and switch to editing it, keeping whatever the
      // reader changed in this form on top of it (and the typed cover URL
      // and platform), so one more press of Update saves their edits.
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
              ? 'This was already in your list — your changes are kept on top of your saved entry. Press Update to save them.'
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
      await axios.delete(`${API}/${id}`)
      removeCachedEntry(id)
      if (id !== entry._id) removeCachedEntry(entry._id)
      // "Removed “X” — Undo": Undo posts the old entry back
      announceRemoved(entry)
      onDeleted(entry._id)
    } catch {
      setError('Delete failed')
      setDeleting(false)
      setConfirm(false)
    }
  }

  const inputStyle = (field) => ({
    width: '100%', minHeight: 42, padding: '9px 14px', background: C.input, borderRadius: 10,
    border: `1px solid ${focusedField === field ? C.primary + '99' : C.borderPrimary}`,
    color: C.text, fontSize: isCompact ? 16 : 14, fontFamily: 'inherit', outline: 'none', colorScheme: 'dark',
    boxSizing: 'border-box', transition: 'border-color .2s, box-shadow .2s',
    boxShadow: focusedField === field ? `0 0 0 3px ${C.primary}1a` : 'none',
    MozAppearance: 'textfield',
  })
  const focusProps = field => ({ onFocus: () => setFocused(field), onBlur: () => setFocused('') })

  const lbl = { fontSize: 10, letterSpacing: '0.24em', color: C.textMuted, textTransform: 'uppercase', fontFamily: FONT.display, fontWeight: 600, marginBottom: 8, display: 'flex', alignItems: 'center', gap: 8 }
  const runeMark = r => <span aria-hidden="true" style={{ color: C.gold, fontSize: 12 }}>{r}</span>

  const pill = (color, solid) => ({
    fontFamily: FONT.display, fontSize: 11, fontWeight: 600, letterSpacing: '0.18em',
    color: solid ? C.bg : color,
    background: solid ? `linear-gradient(135deg, ${color}, ${color}cc)` : `${color}14`,
    border: `1px solid ${solid ? color : color + '55'}`, borderRadius: 999,
    padding: '0 24px', minHeight: 44, width: isCompact ? '100%' : 'auto',
    cursor: 'pointer', transition: 'all .2s',
  })

  // The backdrop only closes on a press that both starts and ends on it, so
  // a text selection dragged out of the dialog doesn't close the form.
  return (
    <>
      <style>{`
        .val-modal input[type=number]::-webkit-inner-spin-button,
        .val-modal input[type=number]::-webkit-outer-spin-button { -webkit-appearance: none; margin: 0; }
        .val-modal::-webkit-scrollbar { width: 6px; }
        .val-modal::-webkit-scrollbar-thumb { background: rgba(245,207,120,.25); border-radius: 6px; }
        .val-step-btn { transition: border-color .15s, background .15s; }
        @media (hover: hover) {
          .val-step-btn:hover { border-color: ${C.primary} !important; background: ${C.primarySoft} !important; }
          .val-rating-clear:hover { color: ${C.red} !important; }
        }
      `}</style>
      <div
        onPointerDown={(e) => { downOnBackdrop.current = e.target === e.currentTarget }}
        onClick={(e) => {
          const fromBackdrop = downOnBackdrop.current
          downOnBackdrop.current = false
          if (fromBackdrop && e.target === e.currentTarget) requestClose()
        }}
        style={{
          position: 'fixed', inset: 0, zIndex: 500,
          background: 'rgba(7,4,3,0.86)',
          display: 'flex', alignItems: isCompact ? 'flex-end' : 'center', justifyContent: 'center',
          padding: isCompact ? 'calc(64px + env(safe-area-inset-top, 0px)) 0 0' : '88px 24px 24px',
        }}
      >
        <div
          ref={dialogRef} tabIndex={-1}
          role="dialog" aria-modal="true" aria-labelledby={fid('heading')}
          className="val-modal"
          style={{
            background: `linear-gradient(180deg, ${C.surfaceHover}, ${C.surface} 30%)`,
            border: `1px solid ${C.borderGold}`,
            borderRadius: isCompact ? '20px 20px 0 0' : 20,
            width: '100%', maxWidth: 760, maxHeight: isCompact ? 'calc(100dvh - 64px - env(safe-area-inset-top, 0px))' : 'calc(100vh - 112px)',
            overflowY: 'auto', overflowX: 'hidden', position: 'relative',
            boxShadow: `0 30px 90px rgba(0,0,0,0.8), 0 0 70px ${C.gold}12`,
            animation: 'val-rise .4s cubic-bezier(.16,1,.3,1)',
            outline: 'none',
          }}
        >
          <EntryHeader
            entry={entry} headingId={fid('heading')} onClose={requestClose}
            signedOut={signedOut} onSignIn={signInAgain} note={note} isCompact={isCompact}
          />

          {/* Body */}
          <div style={{ padding: isCompact ? 18 : 28, display: 'flex', gap: isCompact ? 18 : 30, flexWrap: 'wrap' }}>

            {/* Left — cover */}
            <EntryCover
              title={title} year={year} coverSrc={coverSrc} coverTyped={coverTyped} setCoverBroken={setCoverBroken}
              coverOverride={coverOverride} setCover={setCover} fid={fid} lbl={lbl} runeMark={runeMark}
              inputStyle={inputStyle} focusProps={focusProps} isCompact={isCompact}
            />

            {/* Right — fields */}
            <EntryFields
              form={form} set={set} setCh={setCh} setStatus={setStatus}
              platName={platName} setPlatName={setPlatName} platUrl={platUrl} setPlatUrl={setPlatUrl}
              addPlat={addPlat} removePlat={removePlat} listEntries={listEntries} error={error}
              fid={fid} lbl={lbl} runeMark={runeMark} inputStyle={inputStyle} focusProps={focusProps}
              pill={pill} isCompact={isCompact}
            />
          </div>

          {/* Footer */}
          <EntryFooter
            entry={entry} onDelete={handleDelete} deleting={deleting} confirmDelete={confirmDelete}
            onCancel={requestClose} onSave={handleSave} saving={saving} signedOut={signedOut}
            pill={pill} isCompact={isCompact}
          />
        </div>
      </div>
    </>
  )
}
