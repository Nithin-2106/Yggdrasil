// client/src/pages/Alfheim/EntryModal.jsx
// The add/edit form for one list entry. Used by the Info page (with fresh
// AniList data) and by My List (where `animeData` may be null: the form then
// falls back to the entry's own title, cover and episode total).
import { useState, useCallback, useId, useRef } from 'react'
import { useNavigate, useLocation } from 'react-router-dom'
import { useMediaQuery } from '../../hooks/useMediaQuery'
import { useAuth } from '../../context/AuthContext'
import axios from 'axios'
import {
  detectAnimeFormat,
  getTitle,
  getYear,
  getCover,
} from '../../utils/anilistAnimeSearch'
import { C, FONT } from './theme'
import { Filigree, RuneStone, ElvenStar } from './ornaments'
import { STATUS_CONFIG, STATUSES, myRatingColor } from './entryShared'
import { ratingLabel } from '../../utils/display'
import { useDialog } from './useDialog'
import { upsertEntry, reloadList, removeEntryLocal, restoreEntry, showUndo, resolveId, useAnimeList } from './listStore'
import { TagInput } from '../../components/Tags'
import { themeVars } from '../../components/featureTheme'
import { normaliseTag } from '../../utils/tags'
import { safeHttpUrl } from '../../utils/safeUrl'

const API = '/api/media/anime'

const DISCARD_PROMPT = 'Discard your unsaved changes?'

const placeholder = (size = 30) => (
  <div style={{ width: '100%', height: '100%', display: 'grid', placeItems: 'center', background: `radial-gradient(circle at 50% 40%, ${C.surfaceHover}, ${C.bg})` }}>
    <ElvenStar size={size} color={C.textDim} strokeWidth={1.2} />
  </div>
)

// ── Rating ────────────────────────────────────────────────────────────────────
// Phones and tablets get a full-width slider with −/+ steppers (the 19-segment
// bar is ~10px a segment there). The segment bar stays on mouse devices; its
// hover preview only reacts to a real mouse, so a tap never leaves it stuck.
const RATING_MIN = 1, RATING_MAX = 10, RATING_STEP = 0.5

function RatingSlider({ value, onChange }) {
  const hoverCapable = useMediaQuery('(hover: hover) and (pointer: fine)')
  return (
    <div>
      {hoverCapable
        ? <RatingBar value={value} onChange={onChange} />
        : <RatingTouch value={value} onChange={onChange} />}
      {value && (
        <button
          type="button"
          className="alf-rating-clear"
          onClick={() => onChange(null)}
          style={{ marginTop: 6, fontSize: 10, letterSpacing: '0.15em', color: C.textMuted, background: 'transparent', border: 'none', cursor: 'pointer', fontFamily: FONT.display, padding: '0 4px', minHeight: 44 }}
        >× Clear rating</button>
      )}
    </div>
  )
}

function RatingValue({ display }) {
  return (
    <div style={{ display: 'flex', alignItems: 'baseline', flexWrap: 'wrap', gap: '4px 6px' }}>
      <span style={{ fontFamily: FONT.display, fontSize: 44, fontWeight: 700, color: myRatingColor(display), lineHeight: 1, transition: 'color .15s', textShadow: display ? `0 0 24px ${myRatingColor(display)}55` : 'none' }}>
        {display || '—'}
      </span>
      <span style={{ fontSize: 13, color: C.textDim, fontFamily: FONT.display }}>/10</span>
      {display ? (
        <span style={{ marginLeft: 6, fontFamily: FONT.display, fontSize: 10.5, fontWeight: 600, letterSpacing: '0.18em', textTransform: 'uppercase', color: myRatingColor(display) }}>
          {ratingLabel(display)}
        </span>
      ) : null}
    </div>
  )
}

function RatingBar({ value, onChange }) {
  const [hovered, setHovered] = useState(null)
  const steps = []
  for (let i = RATING_MIN; i <= RATING_MAX; i += RATING_STEP) steps.push(i)
  const display = hovered !== null ? hovered : value
  // Only a mouse previews; touch and pen pointers skip straight to the tap
  const enter = step => e => { if (e.pointerType === 'mouse') setHovered(step) }

  return (
    <div>
      <div style={{ marginBottom: 14 }}><RatingValue display={display} /></div>
      <div role="group" aria-label="My rating" onPointerLeave={() => setHovered(null)} style={{ display: 'flex', gap: 3, width: '100%' }}>
        {steps.map((step, i) => {
          const isActive = value && step <= value
          const isHov    = hovered !== null && step <= hovered
          const col      = myRatingColor(step)
          const isWhole  = step % 1 === 0
          const lit      = isHov || isActive
          return (
            <button
              key={step}
              type="button"
              onClick={() => onChange(value === step ? null : step)}
              onPointerEnter={enter(step)}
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
    </div>
  )
}

function RatingTouch({ value, onChange }) {
  const clamp = v => Math.min(RATING_MAX, Math.max(RATING_MIN, v))
  // From no rating, either step starts in the middle of the scale
  const step = dir => onChange(value == null ? 5 : clamp(value + dir * RATING_STEP))
  const unrated = value == null
  const col = value ? myRatingColor(value) : C.textDim
  const pct = value ? ((value - RATING_MIN) / (RATING_MAX - RATING_MIN)) * 100 : 0
  const btn = {
    width: 44, height: 44, borderRadius: '50%', flexShrink: 0, padding: 0,
    display: 'grid', placeItems: 'center',
    background: C.input, border: `1px solid ${C.borderPrimary}`,
    color: C.primary, fontSize: 20, fontFamily: FONT.display, lineHeight: 1,
    cursor: 'pointer', userSelect: 'none',
    WebkitTapHighlightColor: 'transparent', touchAction: 'manipulation',
  }
  return (
    <div>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginBottom: 12 }}>
        <div>
          <RatingValue display={value} />
          {unrated && (
            <div style={{ marginTop: 6, fontFamily: FONT.story, fontStyle: 'italic', fontSize: 14, color: C.textDim }}>
              Tap the bar to rate
            </div>
          )}
        </div>
        <div style={{ display: 'flex', gap: 10 }}>
          <button type="button" aria-label="Lower rating by half a point" onClick={() => step(-1)} disabled={value === RATING_MIN} style={{ ...btn, opacity: value === RATING_MIN ? 0.4 : 1 }}>−</button>
          <button type="button" aria-label="Raise rating by half a point" onClick={() => step(1)} disabled={value === RATING_MAX} style={{ ...btn, opacity: value === RATING_MAX ? 0.4 : 1 }}>+</button>
        </div>
      </div>
      <input
        type="range"
        // Unrated has no thumb: the bar sits at 5 underneath, so a tap that
        // lands on 5 changes nothing and fires no change event. The click
        // after any tap takes the value under the finger, 5 included.
        className={unrated ? 'alf-rating-range alf-rating-unrated' : 'alf-rating-range'}
        aria-label="My rating"
        aria-valuetext={value ? `${value} out of 10` : 'Not rated'}
        min={RATING_MIN} max={RATING_MAX} step={RATING_STEP}
        value={value ?? 5}
        onChange={e => onChange(Number(e.target.value))}
        onClick={e => { if (unrated) onChange(Number(e.currentTarget.value)) }}
        style={{
          '--alf-rate': col,
          '--alf-fill': `${pct}%`,
          opacity: value ? 1 : 0.55,
        }}
      />
      <div aria-hidden="true" style={{ display: 'flex', justifyContent: 'space-between', marginTop: 2, padding: '0 4px', fontFamily: FONT.display, fontSize: 10, color: C.textDim }}>
        <span>1</span><span>5</span><span>10</span>
      </div>
    </div>
  )
}

// ── Rewatch stepper ────────────────────────────────────────────────────────────
function Stepper({ value, onChange, min = 0, labelId, isCompact }) {
  const btnStyle = {
    width: isCompact ? 44 : 40, height: isCompact ? 44 : 40, borderRadius: '50%', flexShrink: 0,
    display: 'grid', placeItems: 'center',
    background: C.input, border: `1px solid ${C.borderPrimary}`,
    color: C.primary, fontSize: 18, fontFamily: FONT.display,
    cursor: 'pointer', userSelect: 'none', transition: 'border-color .15s, background .15s',
  }
  const on  = (e) => { e.currentTarget.style.borderColor = C.primary; e.currentTarget.style.background = C.primarySoft }
  const off = (e) => { e.currentTarget.style.borderColor = C.borderPrimary; e.currentTarget.style.background = C.input }
  return (
    <div role="group" aria-labelledby={labelId} style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
      <button type="button" aria-label="One fewer" onClick={() => onChange(Math.max(min, (value || 0) - 1))} style={btnStyle} onMouseEnter={on} onMouseLeave={off}>−</button>
      <span aria-live="polite" style={{ minWidth: 30, textAlign: 'center', fontFamily: FONT.display, fontSize: 20, fontWeight: 700, color: C.text }}>
        {value || 0}
      </span>
      <button type="button" aria-label="One more" onClick={() => onChange((value || 0) + 1)} style={btnStyle} onMouseEnter={on} onMouseLeave={off}>+</button>
    </div>
  )
}


// ── Add/Edit modal ────────────────────────────────────────────────────────────
// animeData:     fresh AniList media, or null (edit-only, e.g. from My List or
//                when AniList failed to load).
// existingEntry: the saved list entry, or null to add a new one.
// onSaved(entry) gets the server's response (the saved entry when the API
// returns it); onDeleted(id) gets the deleted entry's _id.
// onFoundExisting(entry), optional: adding hit "already in your list" (the
// page's lookup had failed), so the form switched to the stored entry.
const todayString = () => {
  // Local calendar date, in the YYYY-MM-DD form the date inputs store
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

export default function EntryModal({ animeData, existingEntry: existingProp, onClose, onSaved, onDeleted, onFoundExisting, isCompact }) {
  // Normally the prop; replaced by the stored entry if adding finds a duplicate
  const [existingEntry, setExistingEntry] = useState(existingProp)
  const [notice, setNotice] = useState('')
  const format = animeData ? detectAnimeFormat(animeData) : (existingEntry?.format ?? null)
  const year   = (animeData && getYear(animeData)) || existingEntry?.year || null
  const cover  = (animeData && getCover(animeData)) || existingEntry?.coverImage || ''
  const title  = (animeData && getTitle(animeData)) || existingEntry?.title || ''
  const uid    = useId()
  const fid    = name => `${uid}-${name}`

  // The initial form is built once. For an existing entry a fresh, positive
  // AniList episode count replaces the stored (possibly null or stale) total;
  // it is applied BEFORE the snapshot so it alone doesn't count as an edit,
  // and it is written back on the next Update.
  const buildForm = (entry) => {
    if (entry) {
      // Tags always load as a clean array, so the form edits (and saves) the
      // ones already there instead of starting from nothing
      let out = { ...entry, customTags: Array.isArray(entry.customTags) ? entry.customTags.map(normaliseTag).filter(Boolean) : [] }
      const freshTotal = Number(animeData?.episodes)
      // Skip it if you're already past it, or the form would open failing its own check.
      if (freshTotal > 0 && (entry.episodes?.current ?? 0) <= freshTotal) {
        out = { ...out, episodes: { ...(entry.episodes || {}), current: entry.episodes?.current ?? 0, total: freshTotal } }
      }
      // An empty or AniList cover is refreshed from current data (AniList
      // sometimes replaces cover files); a custom cover is left alone.
      const freshCover = animeData ? getCover(animeData) : ''
      if (freshCover && freshCover !== entry.coverImage && (!entry.coverImage || /^https:\/\/s4\.anilist\.co\//.test(entry.coverImage))) {
        out = { ...out, coverImage: freshCover }
      }
      return out
    }
    return {
      anilistId:    animeData?.id ?? null,
      title,
      coverImage:   cover,
      status:       'Plan to Watch',
      format,
      rating:       null,
      episodes:     { current: 0, total: animeData?.episodes || null },
      year,
      genres:       animeData?.genres || [],
      review:       '',
      rewatchCount: 0,
      dateStarted:  null,
      dateCompleted:null,
      platforms:    [],
      customTags:   [],
    }
  }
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
  const [focusedField, setFocused]  = useState('')
  const dialogRef        = useRef(null)
  const downOnBackdrop   = useRef(false)

  const set   = (k, v) => setForm((f) => ({ ...f, [k]: v }))
  const setEp = (k, v) => setForm((f) => ({ ...f, episodes: { ...f.episodes, [k]: v === '' ? null : Number(v) } }))
  // A typed cover must be a web address that actually loads an image.
  const [coverBroken, setCoverBroken] = useState(false)
  const coverTyped = coverOverride.trim()
  const coverClean = coverTyped ? safeHttpUrl(coverTyped) : null
  const coverSrc = coverTyped ? (coverClean || '') : form.coverImage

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

  // Escape asks before discarding; the page behind doesn't scroll while the
  // form is open; Tab stays inside it; focus moves into the dialog and
  // returns to whatever opened it when it closes.
  useDialog(dialogRef, requestClose)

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

  // Completed maxes out the episode count and fills in today as the
  // completion (and, if empty, start) date; Watching fills in the start date.
  // Dates the user set are never overwritten, and the rewatch count is left
  // alone: only the user changes it.
  const setStatus = (newStatus) => {
    const today = todayString()
    const auto  = autoDates.current
    const next  = { ...form, status: newStatus }
    for (const k of ['dateStarted', 'dateCompleted']) {
      if (auto[k] && next[k] === auto[k]) next[k] = null
      delete auto[k]
    }
    const fill = k => { if (!next[k]) { next[k] = today; auto[k] = today } }
    if (newStatus === 'Completed') {
      if (form.episodes?.total) next.episodes = { ...form.episodes, current: form.episodes.total }
      fill('dateStarted')
      fill('dateCompleted')
    } else if (newStatus === 'Watching') {
      fill('dateStarted')
    }
    setForm(next)
  }
  const setDate = (k, v) => { delete autoDates.current[k]; set(k, v || null) }

  const addPlat = () => {
    if (!platName.trim()) return
    set('platforms', [...(form.platforms || []), { name: platName.trim(), url: platUrl.trim() }])
    setPlatName(''); setPlatUrl('')
  }
  const removePlat = (i) => set('platforms', form.platforms.filter((_, idx) => idx !== i))

  const handleSave = async () => {
    if (signedOut) { setError('You were signed out — sign in again to save'); return }
    if (!form.title?.trim()) { setError('Title is required'); return }
    const cur = form.episodes?.current, tot = form.episodes?.total
    if (cur != null && tot != null && cur > tot) { setError('Episodes watched can’t be more than the total'); return }
    if (form.dateStarted && form.dateCompleted && form.dateCompleted.slice(0, 10) < form.dateStarted.slice(0, 10)) {
      setError('Completion date is before the start date'); return
    }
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
      const res = existingEntry?._id
        ? await axios.put(`${API}/${resolveId(existingEntry)}`, payload)
        : await axios.post(API, payload)
      // Every card, badge and count in the realm follows the saved entry
      if (res?.data?._id) upsertEntry(res.data)
      else reloadList({ quiet: true })
      window.dispatchEvent(new CustomEvent('ygg:saved'))
      onSaved(res?.data)
    } catch (err) {
      if (!existingEntry?._id && err.response?.status === 409 && await switchToStored()) return
      setError(err.response?.data?.message || 'Save failed')
      setSaving(false)
    }
  }

  // Adding found the title already in the list (the page's own check must
  // have failed): load the stored entry and turn this into its edit form.
  // Returns false if it can't be loaded, so the caller shows the error.
  const switchToStored = async () => {
    const id = form.anilistId ?? animeData?.id
    if (id == null) return false
    try {
      const r = await axios.get(API, { params: { anilistId: id } })
      const stored = r.data?.[0]
      if (!stored?._id) return false
      const next = buildForm(stored)
      autoDates.current = {}
      setExistingEntry(stored)
      upsertEntry(stored)
      setInitialForm(next)
      setForm(next)
      setCover(''); setPlatName(''); setPlatUrl('')
      setConfirm(false)
      setError('')
      setNotice('This was already in your list — showing your entry.')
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
      await axios.delete(`${API}/${id}`)
      // The shared list's copy is the freshest (a quick status change may
      // have happened since this form opened); Undo puts that back
      const removed = removeEntryLocal(id) || existingEntry
      const name = removed.title || title
      showUndo(`Removed “${name}”`, () => restoreEntry(removed))
      window.dispatchEvent(new CustomEvent('ygg:saved'))
      onDeleted(existingEntry._id)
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

  return (
    <>
      <style>{`
        .alf-modal input[type=number]::-webkit-inner-spin-button,
        .alf-modal input[type=number]::-webkit-outer-spin-button { -webkit-appearance: none; margin: 0; }
        .alf-modal::-webkit-scrollbar { width: 6px; }
        .alf-modal::-webkit-scrollbar-thumb { background: rgba(242,207,126,.25); border-radius: 6px; }
        @media (hover: hover) { .alf-rating-clear:hover { color: ${C.red} !important; } }
        .alf-rating-range { -webkit-appearance: none; appearance: none; display: block; width: 100%; height: 44px; margin: 0; background: transparent; cursor: pointer; touch-action: pan-y; }
        .alf-rating-range:focus { outline: none; }
        .alf-rating-range:focus-visible { outline: 2px solid ${C.gold}; outline-offset: 2px; border-radius: 8px; }
        .alf-rating-range::-webkit-slider-runnable-track { height: 8px; border-radius: 8px; background: linear-gradient(90deg, var(--alf-rate) var(--alf-fill), rgba(255,255,255,0.08) var(--alf-fill)); }
        .alf-rating-range::-moz-range-track { height: 8px; border-radius: 8px; background: rgba(255,255,255,0.08); }
        .alf-rating-range::-moz-range-progress { height: 8px; border-radius: 8px; background: var(--alf-rate); }
        .alf-rating-range::-webkit-slider-thumb { -webkit-appearance: none; width: 30px; height: 30px; margin-top: -11px; border-radius: 50%; background: ${C.surfaceHover}; border: 2px solid var(--alf-rate); box-shadow: 0 0 14px var(--alf-rate); }
        .alf-rating-unrated::-webkit-slider-thumb { opacity: 0; }
        .alf-rating-unrated::-moz-range-thumb { opacity: 0; }
        .alf-rating-range::-moz-range-thumb { width: 26px; height: 26px; border-radius: 50%; background: ${C.surfaceHover}; border: 2px solid var(--alf-rate); box-shadow: 0 0 14px var(--alf-rate); }
      `}</style>
      <div
        // Only a press that both starts and ends on the backdrop closes, so a
        // text selection dragged out of the dialog doesn't dismiss it.
        onPointerDown={(e) => { downOnBackdrop.current = e.target === e.currentTarget }}
        onClick={(e) => {
          const startedHere = downOnBackdrop.current
          downOnBackdrop.current = false
          if (startedHere && e.target === e.currentTarget) requestClose()
        }}
        style={{
          position: 'fixed', inset: 0, zIndex: 500,
          background: 'rgba(4,6,14,0.86)',
          display: 'flex', alignItems: isCompact ? 'flex-end' : 'center', justifyContent: 'center',
          padding: isCompact ? 'calc(64px + env(safe-area-inset-top, 0px)) 0 0' : '88px 24px 24px',
        }}
      >
        <div
          ref={dialogRef} tabIndex={-1}
          role="dialog" aria-modal="true" aria-labelledby={fid('heading')}
          className="alf-modal"
          style={{
            outline: 'none',
            background: `linear-gradient(180deg, ${C.surfaceHover}, ${C.surface} 30%)`,
            border: `1px solid ${C.borderGold}`,
            borderRadius: isCompact ? '20px 20px 0 0' : 20,
            width: '100%', maxWidth: 760, maxHeight: isCompact ? 'calc(100dvh - 64px - env(safe-area-inset-top, 0px))' : 'calc(100vh - 112px)',
            overflowY: 'auto', position: 'relative',
            boxShadow: `0 30px 90px rgba(0,0,0,0.8), 0 0 70px ${C.gold}12`,
            animation: 'alf-rise .4s cubic-bezier(.16,1,.3,1)',
          }}
        >
          {/* Header */}
          <div style={{ padding: isCompact ? '16px 18px 14px' : '20px 28px 16px', borderBottom: `1px solid ${C.borderGold}`, display: 'flex', alignItems: 'center', justifyContent: 'space-between', position: 'sticky', top: 0, background: C.surfaceHover, zIndex: 10, borderRadius: isCompact ? '20px 20px 0 0' : '20px 20px 0 0' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              <RuneStone rune="ᚨ" color={C.gold} size={28} />
              <span id={fid('heading')} style={{ fontFamily: FONT.display, fontSize: 13, letterSpacing: '0.28em', color: C.gold, textTransform: 'uppercase', fontWeight: 700 }}>
                {existingEntry ? 'Edit Entry' : 'Add to My List'}
              </span>
            </div>
            <button
              type="button" onClick={requestClose} aria-label="Close"
              style={{ width: isCompact ? 44 : 38, height: isCompact ? 44 : 38, flexShrink: 0, borderRadius: '50%', background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.08)', color: C.textMuted, fontSize: 20, cursor: 'pointer', lineHeight: 1 }}
            >×</button>
          </div>

          {/* Body */}
          <div style={{ padding: isCompact ? 18 : 28, display: 'flex', gap: isCompact ? 18 : 30, flexWrap: 'wrap' }}>

            {/* Left — poster */}
            <div style={{ flexShrink: 0, display: 'flex', flexDirection: 'column', gap: 12, width: isCompact ? '100%' : 'auto', alignItems: isCompact ? 'center' : 'flex-start' }}>
              <div style={{ maxWidth: 170, textAlign: isCompact ? 'center' : 'left' }}>
                <div style={{ fontFamily: FONT.display, fontSize: 14, fontWeight: 700, color: C.text, letterSpacing: '0.04em', lineHeight: 1.4 }}>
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
                  style={{ ...inputStyle('cover'), fontSize: isCompact ? 16 : 12 }}
                />
              </div>
            </div>

            {/* Right — fields */}
            <div style={{ flex: 1, minWidth: isCompact ? 0 : 280, display: 'flex', flexDirection: 'column', gap: 20 }}>

              {signedOut && (
                <div role="alert" style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap', padding: '10px 14px', borderRadius: 12, background: `${C.red}14`, border: `1px solid ${C.red}55`, fontFamily: FONT.story, fontStyle: 'italic', fontSize: 16, color: C.text, lineHeight: 1.35 }}>
                  <span style={{ flex: '1 1 180px', minWidth: 0 }}>You were signed out — sign in again to save.</span>
                  <button
                    type="button" onClick={goSignIn}
                    style={{ fontFamily: FONT.display, fontStyle: 'normal', fontSize: 10.5, fontWeight: 700, letterSpacing: '0.2em', color: C.bg, background: `linear-gradient(135deg, ${C.gold}, #E3B45F)`, border: 'none', borderRadius: 999, padding: '0 18px', minHeight: 44, cursor: 'pointer', flexShrink: 0 }}
                  >SIGN IN</button>
                </div>
              )}

              {notice && (
                <div role="status" style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '10px 14px', borderRadius: 12, background: C.goldSoft, border: `1px solid ${C.borderGold}`, fontFamily: FONT.story, fontStyle: 'italic', fontSize: 16, color: C.text, lineHeight: 1.35 }}>
                  <span aria-hidden="true" style={{ fontFamily: FONT.display, fontStyle: 'normal', color: C.gold, fontSize: 14 }}>ᛗ</span>
                  {notice}
                </div>
              )}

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
                <div id={fid('eps')} style={lbl}>{runeMark('ᚹ')} Episodes</div>
                <div role="group" aria-labelledby={fid('eps')} style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
                  <input type="number" min="0" aria-label="Episodes watched" placeholder="Watched" value={form.episodes?.current ?? ''} onChange={(e) => setEp('current', e.target.value)} {...focusProps('epCurrent')} style={{ ...inputStyle('epCurrent'), width: 96, textAlign: 'center' }} />
                  <span style={{ color: C.textDim, fontSize: 16 }}>/</span>
                  <input type="number" min="0" aria-label="Total episodes" placeholder="Total" value={form.episodes?.total ?? ''} onChange={(e) => setEp('total', e.target.value)} {...focusProps('epTotal')} style={{ ...inputStyle('epTotal'), width: 96, textAlign: 'center' }} />
                  {form.episodes?.total > 0 && (
                    <button type="button" onClick={() => setEp('current', String(form.episodes.total))}
                      style={{ fontFamily: FONT.display, fontSize: 10, letterSpacing: '0.14em', color: C.primary, background: 'none', border: 'none', cursor: 'pointer', padding: '8px 4px', minHeight: isCompact ? 44 : 'auto', minWidth: isCompact ? 44 : 'auto' }}>
                      ALL
                    </button>
                  )}
                </div>
              </div>

              <div>
                <div id={fid('rewatch')} style={lbl}>{runeMark('ᚲ')} No. of Times Rewatched</div>
                <Stepper labelId={fid('rewatch')} value={form.rewatchCount} onChange={(v) => set('rewatchCount', v)} isCompact={isCompact} />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: isCompact ? '1fr' : '1fr 1fr', gap: 12 }}>
                <div>
                  <label htmlFor={fid('start')} style={lbl}>{runeMark('ᛞ')} Date Started</label>
                  <input id={fid('start')} type="date" value={form.dateStarted?.split('T')[0] ?? ''} onChange={(e) => setDate('dateStarted', e.target.value)} {...focusProps('dateStart')} style={inputStyle('dateStart')} />
                </div>
                <div>
                  <label htmlFor={fid('end')} style={lbl}>{runeMark('ᛞ')} Date Completed</label>
                  <input id={fid('end')} type="date" value={form.dateCompleted?.split('T')[0] ?? ''} onChange={(e) => setDate('dateCompleted', e.target.value)} {...focusProps('dateEnd')} style={inputStyle('dateEnd')} />
                </div>
              </div>

              <div>
                <div style={lbl}>{runeMark('★')} My Rating</div>
                <RatingSlider value={form.rating} onChange={(v) => set('rating', v)} />
              </div>

              <div>
                <div style={lbl}>{runeMark('ᛚ')} Where to Watch</div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                  {(form.platforms || []).map((p, i) => (
                    <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '6px 8px 6px 14px', background: C.input, border: `1px solid ${C.borderPrimary}`, borderRadius: 10 }}>
                      <span style={{ flex: 1, fontSize: 13, color: C.text }}>{p.name}</span>
                      {p.url && <span style={{ fontSize: 11, color: C.textDim, maxWidth: 140, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{p.url}</span>}
                      <button type="button" aria-label={`Remove ${p.name}`} onClick={() => removePlat(i)} style={{ width: isCompact ? 44 : 30, height: isCompact ? 44 : 30, flexShrink: 0, background: 'none', border: 'none', color: C.red, cursor: 'pointer', fontSize: 16 }}>×</button>
                    </div>
                  ))}
                  <div style={{ display: 'flex', gap: 6, flexWrap: isCompact ? 'wrap' : 'nowrap' }}>
                    <input aria-label="Platform name" placeholder="Platform" value={platName} onChange={(e) => setPlatName(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); addPlat() } }} {...focusProps('platName')} style={{ ...inputStyle('platName'), flex: 1, minWidth: 120 }} />
                    <input aria-label="Platform URL" placeholder="URL (optional)" value={platUrl} onChange={(e) => setPlatUrl(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); addPlat() } }} {...focusProps('platUrl')} style={{ ...inputStyle('platUrl'), flex: 2, minWidth: 160 }} />
                    <button type="button" onClick={addPlat} style={{ ...pill(C.primary, false), width: isCompact ? '100%' : 'auto', padding: '0 16px', minHeight: 42 }}>+ Add</button>
                  </div>
                </div>
              </div>

              <div className="yf" style={themeVars(C)}>
                <TagInput value={form.customTags || []} onChange={(v) => set('customTags', v)} entries={listEntries} />
              </div>

              <div>
                <label htmlFor={fid('review')} style={lbl}>{runeMark('ᚾ')} Review / Notes</label>
                <textarea id={fid('review')} value={form.review} onChange={(e) => set('review', e.target.value)} {...focusProps('review')} placeholder="Your thoughts on this anime…" style={{ ...inputStyle('review'), resize: 'vertical', minHeight: 96, fontFamily: FONT.story, fontSize: 16, lineHeight: 1.55 }} />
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
              {existingEntry && (
                <button
                  type="button" onClick={handleDelete} disabled={deleting}
                  style={{ ...pill(C.red, confirmDelete), padding: '0 20px' }}
                >{deleting ? 'Deleting…' : confirmDelete ? 'Tap again to delete' : '✕ Delete'}</button>
              )}
            </div>
            <div style={{ display: 'flex', gap: 10, flexDirection: isCompact ? 'column' : 'row', width: isCompact ? '100%' : 'auto' }}>
              <button type="button" onClick={requestClose} style={{ ...pill(C.textMuted, false), background: 'transparent', borderColor: 'rgba(255,255,255,0.12)' }}>Cancel</button>
              <button
                type="button" onClick={handleSave} disabled={saving}
                style={{ ...pill(C.gold, true), padding: '0 30px', cursor: saving ? 'wait' : 'pointer', opacity: saving ? 0.7 : 1, boxShadow: `0 0 24px ${C.gold}33` }}
              >{saving ? 'Saving…' : existingEntry ? '✓ Update' : '✓ Submit'}</button>
            </div>
          </div>
        </div>
      </div>
    </>
  )
}
