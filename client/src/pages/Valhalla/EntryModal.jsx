// The add/edit form for a list entry. Works with fresh AniList data
// (mangaData) or without it (mangaData = null), in which case it falls back
// to the stored entry's own title, cover, type and total.
import { useState, useEffect, useId, useRef } from 'react'
import axios from 'axios'
import { useNavigate, useLocation } from 'react-router-dom'
import { useMediaQuery } from '../../hooks/useMediaQuery'
import { useAuth } from '../../context/AuthContext'
import {
  detectMangaType,
  detectMangaFormat,
  getTitle,
  getYear,
  getCover,
} from '../../utils/anilistSearch'
import { C, FONT } from './theme'
import { STATUS_CONFIG, myRatingColor } from './entryStatus'
import { Filigree, RuneStone, ShieldEmblem } from './ornaments'
import { useFocusTrap } from './a11y'
import { upsertCachedEntry, removeCachedEntry, resolveEntryId, useCachedList } from './listCache'
import { announceRemoved } from './listActions'
import { safeHttpUrl } from '../../utils/safeUrl'
import { TagInput } from '../../components/Tags'
import { themeVars } from '../../components/featureTheme'

const API = '/api/media/manga'

// Fields the reader edits in the form. If "Add" turns out to be a duplicate,
// any of these they changed are kept on top of the stored entry.
const EDITABLE = ['status', 'rating', 'chapters', 'rereadCount', 'dateStarted', 'dateCompleted', 'review', 'platforms', 'customTags']
const same = (a, b) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null)

const STATUSES = Object.keys(STATUS_CONFIG)

// Today in the form's own date format (YYYY-MM-DD, local day)
function todayYMD() {
  const d = new Date()
  const pad = n => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

// Chapters read may be a half chapter (45.5); anything else is refused,
// matching the server's rule.
const isWholeOrHalf = n => Number.isFinite(n) && n >= 0 && Number.isInteger(n * 2)

const placeholder = (size = 30) => (
  <div style={{ width: '100%', height: '100%', display: 'grid', placeItems: 'center', background: `radial-gradient(circle at 50% 40%, ${C.surfaceHover}, ${C.bg})` }}>
    <ShieldEmblem size={size} color={C.textDim} strokeWidth={1.2} />
  </div>
)

// ── Rating slider ─────────────────────────────────────────────────────────────
// Desktop: one bar of 19 half-point segments with a hover preview.
// Phones: those segments would be ~10px wide, so it becomes ten whole-number
// buttons (two rows of five) plus a "+½" toggle. Hover previews only run
// on devices that really hover, so they never stick after a tap.
function RatingSlider({ value, onChange, isCompact }) {
  const canHover = useMediaQuery('(hover: hover)')
  const [hovered, setHovered] = useState(null)
  const preview  = canHover ? hovered : null
  const display  = preview !== null ? preview : value
  const hoverProps = step => canHover ? {
    onPointerEnter: e => { if (e.pointerType === 'mouse') setHovered(step) },
    onPointerLeave: () => setHovered(null),
  } : {}

  const header = (
    <div style={{ display: 'flex', alignItems: 'baseline', gap: 6, marginBottom: 14 }}>
      <span style={{ fontFamily: FONT.display, fontSize: 44, fontWeight: 700, color: myRatingColor(display), lineHeight: 1, transition: 'color .15s', textShadow: display ? `0 0 24px ${myRatingColor(display)}55` : 'none' }}>
        {display || '—'}
      </span>
      <span style={{ fontSize: 13, color: C.textDim, fontFamily: FONT.display }}>/10</span>
    </div>
  )

  const clearBtn = value ? (
    <button
      type="button"
      className="val-rating-clear"
      onClick={() => onChange(null)}
      style={{ marginTop: 6, minHeight: 44, fontSize: 10, letterSpacing: '0.15em', color: C.textMuted, background: 'transparent', border: 'none', cursor: 'pointer', fontFamily: FONT.display, padding: '0 4px' }}
    >× Clear rating</button>
  ) : null

  if (isCompact) {
    const whole = value ? Math.floor(value) : null
    const half  = !!value && value % 1 !== 0
    return (
      <div>
        {header}
        <div role="group" aria-label="My rating" style={{ display: 'grid', gridTemplateColumns: 'repeat(5, minmax(0, 1fr))', gap: 6 }}>
          {Array.from({ length: 10 }, (_, i) => i + 1).map(n => {
            const lit = whole !== null && n <= whole
            const col = myRatingColor(n)
            return (
              <button
                key={n}
                type="button"
                // Same whole number again clears; otherwise keep the half if set
                onClick={() => onChange(whole === n ? (half ? n : null) : (half && n < 10 ? n + 0.5 : n))}
                aria-label={`Rate ${n}`}
                aria-pressed={whole === n}
                style={{
                  minHeight: 44, minWidth: 0, padding: 0, borderRadius: 10, cursor: 'pointer',
                  fontFamily: FONT.display, fontSize: 15, fontWeight: 700,
                  color: lit ? C.bg : C.textMuted,
                  background: lit ? col : 'rgba(255,255,255,0.04)',
                  border: `1px solid ${lit ? col : 'rgba(255,255,255,0.1)'}`,
                  boxShadow: whole === n ? `0 0 12px ${col}66` : 'none',
                  WebkitTapHighlightColor: 'transparent', touchAction: 'manipulation',
                }}
              >{n}</button>
            )
          })}
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginTop: 8, flexWrap: 'wrap' }}>
          <button
            type="button"
            onClick={() => onChange(half ? whole : whole + 0.5)}
            disabled={!value || whole >= 10}
            aria-pressed={half}
            style={{
              minHeight: 44, padding: '0 18px', borderRadius: 999, cursor: !value || whole >= 10 ? 'not-allowed' : 'pointer',
              fontFamily: FONT.display, fontSize: 12, fontWeight: 600, letterSpacing: '0.12em',
              color: half ? C.bg : C.primary,
              background: half ? C.primary : C.primarySoft,
              border: `1px solid ${half ? C.primary : C.primary + '55'}`,
              opacity: !value || whole >= 10 ? 0.45 : 1,
              WebkitTapHighlightColor: 'transparent', touchAction: 'manipulation',
            }}
          >+ ½</button>
          {clearBtn}
        </div>
      </div>
    )
  }

  const steps = []
  for (let i = 1; i <= 10; i += 0.5) steps.push(i)

  return (
    <div>
      {header}
      <div role="group" aria-label="My rating" onPointerLeave={() => setHovered(null)} style={{ display: 'flex', gap: 3, width: '100%' }}>
        {steps.map((step, i) => {
          const isActive = value && step <= value
          const isHov    = preview !== null && step <= preview
          const col      = myRatingColor(step)
          const isWhole  = step % 1 === 0
          const lit      = isHov || isActive
          return (
            <button
              key={step}
              type="button"
              onClick={() => onChange(value === step ? null : step)}
              {...hoverProps(step)}
              aria-label={`Rate ${step}`}
              aria-pressed={value === step}
              title={step.toString()}
              style={{
                flex: isWhole ? '2 1 0' : '1 1 0',
                minWidth: 0,
                height: 32,
                background: lit ? col : 'rgba(255,255,255,0.04)',
                border: `1px solid ${lit ? col : 'rgba(255,255,255,0.08)'}`,
                borderRadius: i === 0 ? '8px 2px 2px 8px' : i === steps.length - 1 ? '2px 8px 8px 2px' : 2,
                boxShadow: lit ? `0 0 10px ${col}55` : 'none',
                cursor: 'pointer', transition: 'all .1s', position: 'relative',
                padding: 0,
              }}
            >
              {isWhole && (
                <span style={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', fontSize: 10, fontFamily: FONT.display, color: lit ? C.bg : C.textDim, fontWeight: 700 }}>
                  {step}
                </span>
              )}
            </button>
          )
        })}
      </div>
      {clearBtn}
    </div>
  )
}

// ── Re-read stepper ───────────────────────────────────────────────────────────
function Stepper({ value, onChange, min = 0, labelId }) {
  const btnStyle = {
    width: 44, height: 44, borderRadius: '50%', flexShrink: 0,
    display: 'grid', placeItems: 'center',
    background: C.input, border: `1px solid ${C.borderPrimary}`,
    color: C.primary, fontSize: 18, fontFamily: FONT.display,
    cursor: 'pointer', userSelect: 'none', transition: 'border-color .15s, background .15s',
  }
  return (
    <div role="group" aria-labelledby={labelId} style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
      <button type="button" aria-label="One fewer" onClick={() => onChange(Math.max(min, (value || 0) - 1))} className="val-step-btn" style={btnStyle}>−</button>
      <span aria-live="polite" style={{ minWidth: 30, textAlign: 'center', fontFamily: FONT.display, fontSize: 20, fontWeight: 700, color: C.text }}>
        {value || 0}
      </span>
      <button type="button" aria-label="One more" onClick={() => onChange((value || 0) + 1)} className="val-step-btn" style={btnStyle}>+</button>
    </div>
  )
}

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
  const signInAgain = () => navigate('/profile', { state: { from: location.pathname + location.search } })
  // The reader's own tags are offered as suggestions in the tag box
  const listEntries = useCachedList(user)

  const buildDefault = () => ({
    anilistId:    mangaData?.id ?? null,
    title,
    coverImage:   cover,
    status:       'Plan to Read',
    type, format,
    rating:       null,
    chapters:     { current: 0, total: mangaData?.chapters || null },
    year,
    genres:       mangaData?.genres || [],
    review:       '',
    rereadCount:  0,
    dateStarted:  null,
    dateCompleted:null,
    platforms:    [],
    customTags:   [],
  })

  // For an existing entry, a fresh AniList total replaces the stored one
  // (which may be missing or out of date) and is saved on the next Update.
  // Skipped when the reader is already past it, so the form never opens
  // in an invalid state.
  const buildInitial = (from = existingEntry) => {
    if (!from) return buildDefault()
    const stored = from.chapters || {}
    const chapters = { current: stored.current ?? 0, total: stored.total ?? null }
    const fresh = Number(mangaData?.chapters)
    if (fresh > 0 && (chapters.current || 0) <= fresh) chapters.total = fresh
    // An empty or AniList cover is refreshed from current data (AniList
    // sometimes replaces cover files); a custom cover is left alone.
    const freshCover = mangaData ? getCover(mangaData) : ''
    const keepCover = !freshCover || (from.coverImage && !/^https:\/\/s4\.anilist\.co\//.test(from.coverImage))
    return { ...from, chapters, ...(keepCover ? {} : { coverImage: freshCover }) }
  }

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
  const dialogRef      = useRef(null)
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
    if (isDirty() && !window.confirm('Discard your unsaved changes?')) return
    onClose()
  }

  // The keydown listener is attached once; it always calls the latest
  // requestClose through this ref.
  const requestCloseRef = useRef(requestClose)
  useEffect(() => { requestCloseRef.current = requestClose })

  // Escape asks to close; the page behind doesn't scroll while the form is
  // open; focus moves into the dialog, Tab stays inside it, and focus
  // returns to the opener afterwards.
  useFocusTrap(dialogRef)
  useEffect(() => {
    const opener = document.activeElement
    dialogRef.current?.focus({ preventScroll: true })
    const onKey = e => { if (e.key === 'Escape') { e.preventDefault(); requestCloseRef.current() } }
    window.addEventListener('keydown', onKey)
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      window.removeEventListener('keydown', onKey)
      document.body.style.overflow = prev
      if (opener && opener.isConnected && typeof opener.focus === 'function') opener.focus({ preventScroll: true })
    }
  }, [])

  // Completed maxes out the chapter count and dates the finish (and the
  // start, if missing) as today; Reading dates the start as today. Dates
  // the reader already set are never overwritten. The re-read count is left
  // alone: finishing a title once isn't a re-read.
  const setStatus = (newStatus) => {
    setForm((f) => {
      const next = { ...f, status: newStatus }
      const today = todayYMD()
      if (newStatus === 'Completed') {
        if (f.chapters?.total) next.chapters = { ...f.chapters, current: f.chapters.total }
        if (!f.dateCompleted) next.dateCompleted = today
        if (!f.dateStarted)   next.dateStarted   = today
      }
      if (newStatus === 'Reading' && !f.dateStarted) next.dateStarted = today
      return next
    })
  }

  const addPlat = () => {
    if (!platName.trim()) return
    set('platforms', [...(form.platforms || []), { name: platName.trim(), url: platUrl.trim() }])
    setPlatName(''); setPlatUrl('')
  }
  const removePlat = (i) => set('platforms', form.platforms.filter((_, idx) => idx !== i))

  const handleSave = async () => {
    if (!form.title?.trim()) { setError('Title is required'); return }
    const cur = form.chapters?.current, tot = form.chapters?.total
    if (cur != null && !isWholeOrHalf(cur)) { setError('Progress must be a whole or half number, like 45 or 45.5'); return }
    if (tot != null && !(Number.isInteger(tot) && tot >= 0)) { setError('Total chapters must be a whole number'); return }
    if (cur != null && tot != null && cur > tot) { setError('Chapters read can’t be more than the total'); return }
    if (form.dateStarted && form.dateCompleted && form.dateCompleted.slice(0, 10) < form.dateStarted.slice(0, 10)) {
      setError('Completion date is before the start date'); return
    }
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
            const kept = EDITABLE.filter(k => !same(form[k], initial[k]))
            kept.forEach(k => { merged[k] = form[k] })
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
    color: C.text, fontSize: 14, fontFamily: 'inherit', outline: 'none', colorScheme: 'dark',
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
          padding: isCompact ? '64px 0 0' : '88px 24px 24px',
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
            width: '100%', maxWidth: 760, maxHeight: isCompact ? 'calc(100dvh - 64px)' : 'calc(100vh - 112px)',
            overflowY: 'auto', overflowX: 'hidden', position: 'relative',
            boxShadow: `0 30px 90px rgba(0,0,0,0.8), 0 0 70px ${C.gold}12`,
            animation: 'val-rise .4s cubic-bezier(.16,1,.3,1)',
            outline: 'none',
          }}
        >
          {/* Header */}
          <div style={{ padding: isCompact ? '16px 18px 14px' : '20px 28px 16px', borderBottom: `1px solid ${C.borderGold}`, display: 'flex', alignItems: 'center', justifyContent: 'space-between', position: 'sticky', top: 0, background: C.surfaceHover, zIndex: 10, borderRadius: '20px 20px 0 0' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              <RuneStone rune="ᚨ" color={C.gold} size={28} />
              <span id={fid('heading')} style={{ fontFamily: FONT.display, fontSize: 13, letterSpacing: '0.28em', color: C.gold, textTransform: 'uppercase', fontWeight: 700 }}>
                {entry ? 'Edit Entry' : 'Add to My List'}
              </span>
            </div>
            <button
              type="button" onClick={requestClose} aria-label="Close"
              style={{ width: 44, height: 44, borderRadius: '50%', background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.08)', color: C.textMuted, fontSize: 20, cursor: 'pointer', lineHeight: 1 }}
            >×</button>
          </div>

          {signedOut && (
            <div role="alert" style={{ margin: isCompact ? '14px 18px 0' : '18px 28px 0', padding: '10px 12px 10px 16px', borderRadius: 12, background: `${C.red}14`, border: `1px solid ${C.red}55`, display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
              <span style={{ flex: '1 1 200px', minWidth: 0, color: C.text, fontFamily: FONT.story, fontStyle: 'italic', fontSize: 16 }}>
                You were signed out — sign in again to save.
              </span>
              <button
                type="button" onClick={signInAgain}
                style={{ fontFamily: FONT.display, fontSize: 11, fontWeight: 600, letterSpacing: '0.18em', color: C.bg, background: `linear-gradient(135deg, ${C.gold}, #E2A954)`, border: 'none', borderRadius: 999, padding: '0 18px', minHeight: 44, cursor: 'pointer', flexShrink: 0 }}
              >SIGN IN</button>
            </div>
          )}

          {note && (
            <div role="status" style={{ margin: isCompact ? '14px 18px 0' : '18px 28px 0', padding: '10px 16px', borderRadius: 12, background: C.goldSoft, border: `1px solid ${C.borderGold}`, color: C.text, fontFamily: FONT.story, fontStyle: 'italic', fontSize: 16 }}>
              {note}
            </div>
          )}

          {/* Body */}
          <div style={{ padding: isCompact ? 18 : 28, display: 'flex', gap: isCompact ? 18 : 30, flexWrap: 'wrap' }}>

            {/* Left — cover */}
            <div style={{ flexShrink: 0, display: 'flex', flexDirection: 'column', gap: 12, width: isCompact ? '100%' : 'auto', alignItems: isCompact ? 'center' : 'flex-start' }}>
              <div style={{ maxWidth: 170, textAlign: isCompact ? 'center' : 'left' }}>
                <div style={{ fontFamily: FONT.display, fontSize: 14, fontWeight: 700, color: C.text, letterSpacing: '0.04em', lineHeight: 1.4, overflowWrap: 'anywhere' }}>
                  {title}
                </div>
                {year && <div style={{ fontSize: 11, color: C.gold, fontFamily: FONT.display, marginTop: 4, letterSpacing: '0.12em' }}>{year}</div>}
              </div>
              <div style={{ width: 170, height: 244, background: C.bg, borderRadius: 12, border: `1px solid ${C.borderGold}`, overflow: 'hidden', position: 'relative', flexShrink: 0, boxShadow: '0 14px 40px rgba(0,0,0,0.6)' }}>
                <Filigree color={C.gold} size={11} opacity={0.6} />
                {coverSrc
                  ? <img src={coverSrc} alt="" onError={() => { if (coverTyped) setCoverBroken(true) }} onLoad={() => setCoverBroken(false)} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                  : placeholder(32)
                }
              </div>
              <div style={{ width: 170 }}>
                <label htmlFor={fid('cover')} style={lbl}>{runeMark('ᛈ')} Cover URL</label>
                <input
                  id={fid('cover')}
                  placeholder="Paste image URL…"
                  value={coverOverride}
                  onChange={(e) => { setCover(e.target.value); setCoverBroken(false) }}
                  {...focusProps('cover')}
                  style={{ ...inputStyle('cover'), fontSize: 12 }}
                />
              </div>
            </div>

            {/* Right — fields */}
            <div style={{ flex: 1, minWidth: isCompact ? 0 : 280, display: 'flex', flexDirection: 'column', gap: 20 }}>

              {/* Status as rune chips (same five options as before) */}
              <div>
                <div id={fid('status')} style={lbl}>{runeMark('ᛊ')} Status</div>
                <div role="radiogroup" aria-labelledby={fid('status')} style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                  {STATUSES.map(s => {
                    const cfg = STATUS_CONFIG[s], on = form.status === s
                    return (
                      <button
                        key={s} type="button" role="radio" aria-checked={on}
                        onClick={() => setStatus(s)}
                        style={{
                          display: 'inline-flex', alignItems: 'center', gap: 7,
                          minHeight: isCompact ? 44 : 38, padding: '0 14px', borderRadius: 999, cursor: 'pointer',
                          fontFamily: FONT.display, fontSize: 11, fontWeight: 600, letterSpacing: '0.08em',
                          color: on ? C.bg : cfg.color,
                          background: on ? cfg.color : `${cfg.color}10`,
                          border: `1px solid ${on ? cfg.color : cfg.color + '44'}`,
                          boxShadow: on ? `0 0 16px ${cfg.color}55` : 'none',
                          transition: 'all .2s',
                        }}
                      >
                        <span aria-hidden="true" style={{ fontSize: 13 }}>{cfg.rune}</span>{s}
                      </button>
                    )
                  })}
                </div>
              </div>

              <div>
                <div id={fid('chapters')} style={lbl}>{runeMark('ᚹ')} Chapters</div>
                <div style={{ fontSize: 13, color: C.textDim, fontFamily: FONT.story, fontStyle: 'italic', margin: '-2px 0 8px' }}>Half chapters are fine, like 45.5</div>
                <div role="group" aria-labelledby={fid('chapters')} style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
                  <input type="number" min="0" step="0.5" inputMode="decimal" aria-label="Chapters read" placeholder="Read" value={form.chapters?.current ?? ''} onChange={(e) => setCh('current', e.target.value)} {...focusProps('chCurrent')} style={{ ...inputStyle('chCurrent'), width: 96, textAlign: 'center' }} />
                  <span style={{ color: C.textDim, fontSize: 16 }}>/</span>
                  <input type="number" min="0" step="1" inputMode="numeric" aria-label="Total chapters" placeholder="Total" value={form.chapters?.total ?? ''} onChange={(e) => setCh('total', e.target.value)} {...focusProps('chTotal')} style={{ ...inputStyle('chTotal'), width: 96, textAlign: 'center' }} />
                  {form.chapters?.total > 0 && (
                    <button type="button" onClick={() => setCh('current', String(form.chapters.total))}
                      aria-label={`Mark all ${form.chapters.total} chapters read`}
                      style={{ fontFamily: FONT.display, fontSize: 10, letterSpacing: '0.14em', color: C.primary, background: 'none', border: 'none', cursor: 'pointer', padding: '0 8px', minHeight: 44 }}>
                      ALL
                    </button>
                  )}
                </div>
              </div>

              <div>
                <div id={fid('reread')} style={lbl}>{runeMark('ᚲ')} No. of Times Read</div>
                <Stepper labelId={fid('reread')} value={form.rereadCount} onChange={(v) => set('rereadCount', v)} />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: isCompact ? '1fr' : '1fr 1fr', gap: 12 }}>
                <div>
                  <label htmlFor={fid('start')} style={lbl}>{runeMark('ᛞ')} Date Started</label>
                  <input id={fid('start')} type="date" value={form.dateStarted?.split('T')[0] ?? ''} onChange={(e) => set('dateStarted', e.target.value || null)} {...focusProps('dateStart')} style={inputStyle('dateStart')} />
                </div>
                <div>
                  <label htmlFor={fid('end')} style={lbl}>{runeMark('ᛞ')} Date Completed</label>
                  <input id={fid('end')} type="date" value={form.dateCompleted?.split('T')[0] ?? ''} onChange={(e) => set('dateCompleted', e.target.value || null)} {...focusProps('dateEnd')} style={inputStyle('dateEnd')} />
                </div>
              </div>

              <div>
                <div style={lbl}>{runeMark('★')} My Rating</div>
                <RatingSlider value={form.rating} onChange={(v) => set('rating', v)} isCompact={isCompact} />
              </div>

              <div>
                <div style={lbl}>{runeMark('ᛚ')} Where to Read</div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                  {(form.platforms || []).map((p, i) => (
                    <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '6px 8px 6px 14px', background: C.input, border: `1px solid ${C.borderPrimary}`, borderRadius: 10, minWidth: 0 }}>
                      <span style={{ flex: 1, minWidth: 0, fontSize: 13, color: C.text, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{p.name}</span>
                      {p.url && <span style={{ fontSize: 11, color: C.textDim, maxWidth: 140, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{p.url}</span>}
                      <button type="button" aria-label={`Remove ${p.name}`} onClick={() => removePlat(i)} style={{ width: 44, height: 44, flexShrink: 0, background: 'none', border: 'none', color: C.red, cursor: 'pointer', fontSize: 16 }}>×</button>
                    </div>
                  ))}
                  <div style={{ display: 'flex', gap: 6, flexWrap: isCompact ? 'wrap' : 'nowrap' }}>
                    <input aria-label="Platform name" placeholder="Platform" value={platName} onChange={(e) => setPlatName(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); addPlat() } }} {...focusProps('platName')} style={{ ...inputStyle('platName'), flex: 1, minWidth: 120 }} />
                    <input aria-label="Platform URL" placeholder="URL (optional)" value={platUrl} onChange={(e) => setPlatUrl(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); addPlat() } }} {...focusProps('platUrl')} style={{ ...inputStyle('platUrl'), flex: 2, minWidth: 160 }} />
                    <button type="button" onClick={addPlat} style={{ ...pill(C.primary, false), width: isCompact ? '100%' : 'auto', padding: '0 16px', minHeight: 42 }}>+ Add</button>
                  </div>
                </div>
              </div>

              <div>
                <label htmlFor={fid('review')} style={lbl}>{runeMark('ᚾ')} Review / Notes</label>
                <textarea id={fid('review')} value={form.review ?? ''} onChange={(e) => set('review', e.target.value)} {...focusProps('review')} placeholder="Your thoughts on this title…" style={{ ...inputStyle('review'), resize: 'vertical', minHeight: 96, fontFamily: FONT.story, fontSize: 16, lineHeight: 1.55 }} />
              </div>

              <div className="yf" style={themeVars(C)}>
                <TagInput
                  value={Array.isArray(form.customTags) ? form.customTags : []}
                  onChange={tags => set('customTags', tags)}
                  entries={listEntries || []}
                />
              </div>

              {error && <div role="alert" style={{ fontSize: 13, color: C.red }}>{error}</div>}
            </div>
          </div>

          {/* Footer */}
          <div
            style={{
              padding: isCompact ? '14px 18px calc(18px + env(safe-area-inset-bottom))' : '16px 28px 22px',
              borderTop: `1px solid ${C.borderGold}`,
              display: 'flex',
              flexDirection: isCompact ? 'column-reverse' : 'row',
              justifyContent: 'space-between',
              alignItems: isCompact ? 'stretch' : 'center',
              gap: 10,
              position: 'sticky',
              bottom: 0,
              background: C.surface,
            }}
          >
            <div>
              {entry && (
                <button
                  type="button" onClick={handleDelete} disabled={deleting}
                  style={{ ...pill(C.red, confirmDelete), padding: '0 20px' }}
                >{deleting ? 'Deleting…' : confirmDelete ? 'Tap again to delete' : '✕ Delete'}</button>
              )}
            </div>
            <div style={{ display: 'flex', gap: 10, flexDirection: isCompact ? 'column' : 'row', width: isCompact ? '100%' : 'auto' }}>
              <button type="button" onClick={requestClose} style={{ ...pill(C.textMuted, false), background: 'transparent', borderColor: 'rgba(255,255,255,0.12)' }}>Cancel</button>
              <button
                type="button" onClick={handleSave} disabled={saving || signedOut}
                title={signedOut ? 'Sign in again to save' : undefined}
                style={{ ...pill(C.gold, true), padding: '0 30px', cursor: saving ? 'wait' : signedOut ? 'not-allowed' : 'pointer', opacity: saving || signedOut ? 0.6 : 1, boxShadow: `0 0 24px ${C.gold}33` }}
              >{saving ? 'Saving…' : entry ? '✓ Update' : '✓ Submit'}</button>
            </div>
          </div>
        </div>
      </div>
    </>
  )
}
