// client/src/pages/Midgard/EntryModal.jsx
// Add/edit modal for a list entry. Works with TMDB data (from the Info page)
// or without it (My List, Dashboard, or when TMDB fails) — then it falls back
// to the entry's own title, cover, type and episode total.
import { useState, useId, useMemo, useRef, useCallback, useEffect } from 'react'
import axios from 'axios'
import { useNavigate, useLocation } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'
import { C, FONT, TYPE_COLOR } from './theme'
import { Filigree, RuneStone, SerpentEmblem } from './ornaments'
import { API, STATUS_CONFIG, STATUSES, DRAMA_TYPES, FORMATS, detectType, myRatingColor, todayInputDate, normKind } from './entryShared'
import { useDialog } from './useDialog'
import { safeHttpUrl } from '../../utils/safeUrl'
import { fetchTvSlim } from '../../utils/tmdbSearch'
import { useMyList } from './myListStore'
import { TagInput } from '../../components/Tags'
import { themeVars } from '../../components/featureTheme'

const IMG_BASE = 'https://image.tmdb.org/t/p'

// Fields that choosing Completed may fill in (and leaving it may restore)
const AUTO_KEYS = ['episodes', 'dateCompleted', 'dateStarted']

const placeholder = (size = 30) => (
  <div style={{ width: '100%', height: '100%', display: 'grid', placeItems: 'center', background: `radial-gradient(circle at 50% 40%, ${C.surfaceHover}, ${C.bg})` }}>
    <SerpentEmblem size={size} color={C.textDim} strokeWidth={1.2} />
  </div>
)

// ── Rating slider ─────────────────────────────────────────────────────────────
// Hover previews only exist on devices that really hover; on touch screens
// the bar is 44px tall and can be tapped or dragged along (pan-y keeps the
// page scrollable). Each step stays a real button for keyboard users.
const canHover = typeof window !== 'undefined' && window.matchMedia?.('(hover: hover)').matches

function RatingSlider({ value, onChange, isCompact }) {
  const [hovered, setHovered] = useState(null)
  const [dragging, setDragging] = useState(null) // value previewed while dragging
  const drag = useRef(null)
  const steps = []
  for (let i = 1; i <= 10; i += 0.5) steps.push(i)
  const preview = dragging ?? hovered
  const display = preview !== null ? preview : value

  // The step under a pointer x-position (null when outside the bar)
  const stepAt = (e) => {
    const bar = e.currentTarget
    const rect = bar.getBoundingClientRect()
    const x = Math.min(Math.max(e.clientX, rect.left + 1), rect.right - 1)
    const el = document.elementFromPoint(x, rect.top + rect.height / 2)?.closest?.('[data-step]')
    return el && bar.contains(el) ? Number(el.dataset.step) : null
  }

  const onPointerDown = (e) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return
    const step = stepAt(e)
    if (step == null) return
    drag.current = { start: step, moved: false, startX: e.clientX }
    setDragging(step)
  }
  const onPointerMove = (e) => {
    if (!drag.current) return
    if (Math.abs(e.clientX - drag.current.startX) > 6 && !drag.current.moved) {
      drag.current.moved = true
      e.currentTarget.setPointerCapture?.(e.pointerId)
    }
    const step = stepAt(e)
    if (step != null) setDragging(step)
  }
  const onPointerUp = (e) => {
    if (!drag.current) return
    const step = stepAt(e) ?? dragging
    const tap = !drag.current.moved
    drag.current = null
    setDragging(null)
    if (step == null) return
    // Tapping the current score clears it, as before
    onChange(tap && value === step ? null : step)
  }
  const onPointerCancel = () => { drag.current = null; setDragging(null) }

  return (
    <div>
      <div style={{ display: 'flex', alignItems: 'baseline', gap: 6, marginBottom: 14 }}>
        <span style={{ fontFamily: FONT.display, fontSize: 44, fontWeight: 700, color: myRatingColor(display), lineHeight: 1, transition: 'color .15s', textShadow: display ? `0 0 24px ${myRatingColor(display)}55` : 'none' }}>
          {display || '—'}
        </span>
        <span style={{ fontSize: 13, color: C.textDim, fontFamily: FONT.display }}>/10</span>
      </div>
      <div
        role="group" aria-label="My rating"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerCancel}
        style={{ display: 'flex', gap: isCompact ? 2 : 3, width: '100%', touchAction: 'pan-y', userSelect: 'none', WebkitUserSelect: 'none' }}
      >
        {steps.map((step, i) => {
          const isActive = value && step <= value
          const isHov    = preview !== null && step <= preview
          const col      = myRatingColor(step)
          const isWhole  = step % 1 === 0
          const lit      = preview !== null ? isHov : isActive
          return (
            <button
              key={step}
              type="button"
              data-step={step}
              // Pointer taps are handled by the bar; this handles keyboard (detail 0)
              onClick={e => { if (e.detail === 0) onChange(value === step ? null : step) }}
              onMouseEnter={canHover ? () => setHovered(step) : undefined}
              onMouseLeave={canHover ? () => setHovered(null) : undefined}
              aria-label={`Rate ${step}`}
              aria-pressed={value === step}
              title={canHover ? step.toString() : undefined}
              style={{
                flex: isWhole ? '2 1 0' : '1 1 0',
                minWidth: 0,
                height: isCompact ? 44 : 34,
                background: lit ? col : 'rgba(255,255,255,0.04)',
                border: `1px solid ${lit ? col : 'rgba(255,255,255,0.08)'}`,
                borderRadius: i === 0 ? '8px 2px 2px 8px' : i === steps.length - 1 ? '2px 8px 8px 2px' : 2,
                boxShadow: lit ? `0 0 10px ${col}55` : 'none',
                cursor: 'pointer', transition: 'background .1s, border-color .1s', position: 'relative',
                padding: 0, WebkitTapHighlightColor: 'transparent',
              }}
            >
              {isWhole && (
                <span style={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', fontSize: 10, fontFamily: FONT.display, color: lit ? C.bg : C.textDim, fontWeight: 700, pointerEvents: 'none' }}>
                  {step}
                </span>
              )}
            </button>
          )
        })}
      </div>
      {value && (
        <button
          type="button"
          className="mid-rating-clear"
          onClick={() => onChange(null)}
          style={{ marginTop: 6, fontSize: 10, letterSpacing: '0.15em', color: C.textMuted, background: 'transparent', border: 'none', cursor: 'pointer', fontFamily: FONT.display, padding: '0 4px', minHeight: 44 }}
        >× Clear rating</button>
      )}
    </div>
  )
}

// ── Times-watched stepper ─────────────────────────────────────────────────────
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
// `tmdbData` may be null: the modal then edits the entry with what it already
// stores. onSaved receives the saved entry (from the API) when available.
// `notice` is a note shown above the form; `onConflict` (optional) is called
// when adding fails because the title is already in the list (409) and
// resolves true if it switched to the stored entry.
// `kind` is 'movie' for a film (tmdbData is then the film's details, with the
// series field names: name, first_air_date…); entries carry their own tmdbKind.
// Saves and deletes also update the realm's shared list; a delete offers Undo.
export default function EntryModal({ tmdbData = null, existingEntry = null, kind, notice = '', onConflict, onClose, onSaved, onDeleted, isCompact }) {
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
  const uid    = useId()
  const fid    = name => `${uid}-${name}`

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

  // Built once. For an existing entry, TMDB's fresh episode count wins when it
  // is larger: TMDB often only counted aired episodes when the drama was added,
  // which leaves a stale, too-low total that blocks saving progress past it.
  // (Not when a season is tracked: the total is then that season's.)
  const [initialForm] = useState(() => {
    if (existingEntry) {
      if (existingEntry.season?.current) return existingEntry
      const fresh  = Number(tmdb?.number_of_episodes)
      const stored = Number(existingEntry.episodes?.total) || 0
      if (Number.isFinite(fresh) && fresh > 0 && fresh > stored) {
        return { ...existingEntry, episodes: { ...(existingEntry.episodes || { current: 0 }), total: fresh } }
      }
      return existingEntry
    }
    // A new multi-season show starts on season 1, counting its episodes
    const realSeasons = (tmdbSeasons || []).filter(s => s.season_number > 0).sort((a, b) => a.season_number - b.season_number)
    const startSeason = !isFilm && realSeasons.length > 1 ? realSeasons[0] : null
    return {
      tmdbId:        tmdb?.id ?? null,
      tmdbKind:      entryKind,
      season:        startSeason ? { current: startSeason.season_number, total: realSeasons.length } : { current: null, total: null },
      title,
      coverImage:    poster,
      status:        'Plan to Watch',
      type,
      format:        isFilm ? 'Movie' : 'Series',
      rating:        null,
      episodes:      { current: 0, total: isFilm ? 1 : (startSeason?.episode_count || tmdb?.number_of_episodes || null) },
      year:          year ? parseInt(year, 10) : null,
      genres:        (tmdb?.genres || []).map(g => g.name),
      review:        '',
      rewatchCount:  0,
      dateStarted:   null,
      dateCompleted: null,
      platforms:     [],
      customTags:    [],
    }
  })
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
  const [focusedField, setFocused]  = useState('')

  const set   = (k, v) => setForm((f) => ({ ...f, [k]: v }))
  const setEp = (k, v) => setForm((f) => ({ ...f, episodes: { ...f.episodes, [k]: v === '' ? null : Number(v) } }))
  // Whether episodes watched was typed in this session (a season change keeps it then)
  const typedCurrent = useRef(false)
  // Season n (null = the whole show): the total becomes that season's episode
  // count and watched resets to 0, unless it was typed.
  const pickSeason = (n) => {
    const s = n == null ? null : seasonList.find(x => x.season_number === n)
    setForm(f => {
      if ((f.season?.current ?? null) === (n ?? null)) return f
      const total = s ? (Number(s.episode_count) || null)
        : (Number(tmdb?.number_of_episodes) || seasonList.reduce((sum, x) => sum + (Number(x.episode_count) || 0), 0) || f.episodes?.total || null)
      return {
        ...f,
        season: { current: n ?? null, total: seasonList.length || null },
        episodes: { ...f.episodes, total, current: typedCurrent.current ? (f.episodes?.current ?? 0) : 0 },
      }
    })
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

  // A backdrop click only closes if the pointer also went down on the
  // backdrop — a text selection dragged out of the dialog must not close it.
  const downOnBackdrop = useRef(false)

  // Escape closes; the page behind doesn't scroll while the form is open.
  // Focus moves into the dialog, Tab stays inside it, and focus returns to
  // whatever opened it on close. (useDialog always calls the latest
  // requestClose without re-binding its key listener.)
  const dialogRef = useDialog(requestClose)

  // The session can end while the form is open (a 401 elsewhere signs the
  // user out). The form stays as typed; this offers a way back in.
  const { user, loading: authLoading } = useAuth()
  const signedOut = !authLoading && !user
  const navigate = useNavigate()
  const location = useLocation()
  const signIn = () => navigate('/profile', { state: { from: location.pathname + location.search } })

  // What Completed filled in, and what was there before, so tapping it by
  // mistake and then another status puts the old values back.
  const completedFill = useRef(null)

  // Completed maxes out the episode count and fills an empty completion date
  // (and an empty start date) with today; Watching fills an empty start date.
  // Dates the user already set are never overwritten. Times-watched is left
  // alone (it counts rewatches). Leaving Completed again (before saving)
  // restores whatever Completed changed, unless it was edited since.
  const setStatus = (newStatus) => {
    const f = form
    if (newStatus === f.status) return
    const next = { ...f, status: newStatus }
    const today = todayInputDate()
    const fill = completedFill.current
    if (f.status === 'Completed' && fill) {
      for (const k of AUTO_KEYS) if (f[k] === fill.filled[k]) next[k] = fill.prev[k]
      completedFill.current = null
    }
    if (newStatus === 'Completed') {
      if (f.episodes?.total) next.episodes = { ...f.episodes, current: f.episodes.total }
      if (!f.dateCompleted) next.dateCompleted = today
      if (!f.dateStarted) next.dateStarted = today
      completedFill.current = {
        prev:   Object.fromEntries(AUTO_KEYS.map(k => [k, f[k]])),
        filled: Object.fromEntries(AUTO_KEYS.map(k => [k, next[k]])),
      }
    }
    if (newStatus === 'Watching' && !next.dateStarted) next.dateStarted = today
    setForm(next)
  }

  const addPlat = () => {
    if (!platName.trim()) return
    set('platforms', [...(form.platforms || []), { name: platName.trim(), url: platUrl.trim() }])
    setPlatName(''); setPlatUrl('')
  }
  const removePlat = (i) => set('platforms', form.platforms.filter((_, idx) => idx !== i))

  const handleSave = async () => {
    if (!(form.title || '').trim()) { setError('Title is required'); return }
    const cur = form.episodes?.current, tot = form.episodes?.total
    if (cur != null && tot > 0 && cur > tot) { setError('Episodes watched can’t be more than the total'); return }
    if (form.dateStarted && form.dateCompleted && form.dateCompleted.slice(0, 10) < form.dateStarted.slice(0, 10)) {
      setError('Completion date is before the start date'); return
    }
    if (!platName.trim() && platUrl.trim()) { setError('Give the platform a name, or clear its URL'); return }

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

  // Small single-choice chip in the status chips' style (no rune)
  const chip = (label, color, on, onClick, key) => (
    <button
      key={key} type="button" role="radio" aria-checked={on} onClick={onClick}
      style={{
        minHeight: isCompact ? 44 : 38, padding: '0 14px', borderRadius: 999, cursor: 'pointer',
        fontFamily: FONT.display, fontSize: 11, fontWeight: 600, letterSpacing: '0.08em',
        color: on ? C.bg : color,
        background: on ? color : `${color}10`,
        border: `1px solid ${on ? color : color + '44'}`,
        boxShadow: on ? `0 0 16px ${color}55` : 'none',
        transition: 'all .2s',
      }}
    >{label}</button>
  )

  return (
    <>
      <style>{`
        .mid-modal input[type=number]::-webkit-inner-spin-button,
        .mid-modal input[type=number]::-webkit-outer-spin-button { -webkit-appearance: none; margin: 0; }
        .mid-modal:focus { outline: none; }
        .mid-modal::-webkit-scrollbar { width: 6px; }
        .mid-modal::-webkit-scrollbar-thumb { background: rgba(238,199,114,.25); border-radius: 6px; }
      `}</style>
      <div
        onPointerDown={(e) => { downOnBackdrop.current = e.target === e.currentTarget }}
        onClick={(e) => {
          const startedHere = downOnBackdrop.current
          downOnBackdrop.current = false
          if (startedHere && e.target === e.currentTarget) requestClose()
        }}
        style={{
          position: 'fixed', inset: 0, zIndex: 500,
          background: 'rgba(3,7,10,0.86)',
          display: 'flex', alignItems: isCompact ? 'flex-end' : 'center', justifyContent: 'center',
          padding: isCompact ? '64px 0 0' : '88px 24px 24px',
        }}
      >
        <div
          ref={dialogRef} tabIndex={-1}
          role="dialog" aria-modal="true" aria-labelledby={fid('heading')}
          className="mid-modal"
          style={{
            background: `linear-gradient(180deg, ${C.surfaceHover}, ${C.surface} 30%)`,
            border: `1px solid ${C.borderGold}`,
            borderRadius: isCompact ? '20px 20px 0 0' : 20,
            width: '100%', maxWidth: 760, maxHeight: isCompact ? 'calc(100dvh - 64px)' : 'calc(100vh - 112px)',
            overflowY: 'auto', overflowX: 'hidden', position: 'relative',
            boxShadow: `0 30px 90px rgba(0,0,0,0.8), 0 0 70px ${C.gold}12`,
            animation: 'mid-rise .4s cubic-bezier(.16,1,.3,1)',
          }}
        >
          {/* Header */}
          <div style={{ padding: isCompact ? '16px 18px 14px' : '20px 28px 16px', borderBottom: `1px solid ${C.borderGold}`, display: 'flex', alignItems: 'center', justifyContent: 'space-between', position: 'sticky', top: 0, background: C.surfaceHover, zIndex: 10, borderRadius: '20px 20px 0 0' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              <RuneStone rune="ᛚ" color={C.gold} size={28} />
              <span id={fid('heading')} style={{ fontFamily: FONT.display, fontSize: 13, letterSpacing: '0.28em', color: C.gold, textTransform: 'uppercase', fontWeight: 700 }}>
                {existingEntry ? 'Edit Entry' : 'Add to My List'}
              </span>
            </div>
            <button
              type="button" onClick={requestClose} aria-label="Close"
              style={{ width: 44, height: 44, borderRadius: '50%', background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.08)', color: C.textMuted, fontSize: 20, cursor: 'pointer', lineHeight: 1 }}
            >×</button>
          </div>

          {/* Body */}
          <div style={{ padding: isCompact ? 18 : 28, display: 'flex', gap: isCompact ? 18 : 30, flexWrap: 'wrap' }}>

            {/* Left — poster */}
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
                {canRestorePoster && (
                  <button
                    type="button"
                    onClick={restoreTmdbPoster}
                    style={{
                      marginTop: 8, width: '100%', minHeight: 44, borderRadius: 999, cursor: 'pointer',
                      display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 7,
                      fontFamily: FONT.display, fontSize: 10, fontWeight: 600, letterSpacing: '0.14em', textTransform: 'uppercase',
                      color: C.primary, background: C.primarySoft, border: `1px solid ${C.primary}55`,
                    }}
                  >
                    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <path d="M4 12a8 8 0 1 0 2.3-5.6M4 4v5h5" />
                    </svg>
                    Use TMDB poster
                  </button>
                )}
              </div>
            </div>

            {/* Right — fields */}
            <div style={{ flex: 1, minWidth: isCompact ? 0 : 280, display: 'flex', flexDirection: 'column', gap: 20 }}>

              {signedOut && (
                <div role="alert" style={{
                  display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10,
                  padding: '10px 14px', borderRadius: 12,
                  background: C.redSoft, border: `1px solid ${C.red}44`,
                }}>
                  <span style={{ fontFamily: FONT.story, fontStyle: 'italic', fontSize: 16, color: C.text, minWidth: 0 }}>
                    You were signed out — sign in again to save.
                  </span>
                  <button type="button" onClick={signIn} style={{
                    fontFamily: FONT.display, fontSize: 10.5, fontWeight: 600, letterSpacing: '0.2em',
                    color: C.bg, background: `linear-gradient(135deg, ${C.gold}, #D9AC55)`, border: 'none',
                    borderRadius: 999, padding: '0 20px', minHeight: 44, cursor: 'pointer', flexShrink: 0,
                  }}>SIGN IN</button>
                </div>
              )}

              {notice && (
                <div role="status" style={{
                  padding: '10px 14px', borderRadius: 12, fontFamily: FONT.story, fontStyle: 'italic', fontSize: 16,
                  color: C.text, background: C.primarySoft, border: `1px solid ${C.borderPrimary}`,
                }}>{notice}</div>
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

              {/* Origin and format: detected from TMDB, but correctable */}
              <div style={{ display: 'grid', gridTemplateColumns: isCompact ? '1fr' : 'auto 1fr', gap: isCompact ? 16 : 22 }}>
                <div>
                  <div id={fid('type')} style={lbl}>{runeMark('ᛗ')} Origin</div>
                  <div role="radiogroup" aria-labelledby={fid('type')} style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                    {DRAMA_TYPES.map(t => chip(t.label, TYPE_COLOR[t.key] || C.primary, form.type === t.key, () => set('type', t.key), t.key))}
                  </div>
                </div>
                <div>
                  <div id={fid('format')} style={lbl}>{runeMark('ᚠ')} Format</div>
                  <div role="radiogroup" aria-labelledby={fid('format')} style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                    {FORMATS.map(f => chip(f, C.silver, form.format === f, () => set('format', f), f))}
                  </div>
                </div>
              </div>

              {multiSeason && (
                <div>
                  <div id={fid('season')} style={lbl}>{runeMark('ᚢ')} Season</div>
                  {seasonList.length <= 10 ? (
                    <div role="radiogroup" aria-labelledby={fid('season')} style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                      {chip('Whole show', C.silver, !form.season?.current, () => pickSeason(null), 'all')}
                      {seasonList.map(sn => chip(`S${sn.season_number}`, C.primary, form.season?.current === sn.season_number, () => pickSeason(sn.season_number), sn.season_number))}
                    </div>
                  ) : (
                    <select
                      aria-labelledby={fid('season')}
                      value={form.season?.current ?? ''}
                      onChange={e => pickSeason(e.target.value === '' ? null : Number(e.target.value))}
                      {...focusProps('season')}
                      style={{ ...inputStyle('season'), width: isCompact ? '100%' : 220 }}
                    >
                      <option value="">Whole show</option>
                      {seasonList.map(sn => (
                        <option key={sn.season_number} value={sn.season_number}>Season {sn.season_number} · {sn.episode_count} eps</option>
                      ))}
                    </select>
                  )}
                </div>
              )}

              {!isFilm && (
              <div>
                <div id={fid('episodes')} style={lbl}>{runeMark('ᚹ')} Episodes{multiSeason && form.season?.current ? <span style={{ color: C.primary, letterSpacing: '0.12em' }}>· Season {form.season.current}</span> : null}</div>
                <div role="group" aria-labelledby={fid('episodes')} style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
                  <input type="number" min="0" aria-label="Episodes watched" placeholder="Watched" value={form.episodes?.current ?? ''} onChange={(e) => { typedCurrent.current = true; setEp('current', e.target.value) }} {...focusProps('epCurrent')} style={{ ...inputStyle('epCurrent'), width: 96, textAlign: 'center' }} />
                  <span style={{ color: C.textDim, fontSize: 16 }}>/</span>
                  <input type="number" min="0" aria-label="Total episodes" placeholder="Total" value={form.episodes?.total ?? ''} onChange={(e) => setEp('total', e.target.value)} {...focusProps('epTotal')} style={{ ...inputStyle('epTotal'), width: 96, textAlign: 'center' }} />
                  {form.episodes?.total > 0 && (
                    <button type="button" onClick={() => setEp('current', String(form.episodes.total))}
                      aria-label={`Mark all ${form.episodes.total} episodes watched`}
                      style={{ fontFamily: FONT.display, fontSize: 10, letterSpacing: '0.14em', color: C.primary, background: 'none', border: 'none', cursor: 'pointer', padding: '8px 4px', ...(isCompact ? { minHeight: 44, minWidth: 44 } : {}) }}>
                      ALL
                    </button>
                  )}
                </div>
              </div>
              )}

              <div>
                <div id={fid('rewatch')} style={lbl}>{runeMark('ᚲ')} No. of Times Watched</div>
                <Stepper labelId={fid('rewatch')} value={form.rewatchCount} onChange={(v) => set('rewatchCount', v)} isCompact={isCompact} />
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
                <div style={lbl}>{runeMark('ᛚ')} Where to Watch</div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                  {(form.platforms || []).map((p, i) => (
                    <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '6px 8px 6px 14px', background: C.input, border: `1px solid ${C.borderPrimary}`, borderRadius: 10, minWidth: 0 }}>
                      <span style={{ flex: 1, minWidth: 0, fontSize: 13, color: C.text, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{p.name}</span>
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

              {/* Tags and moods (customTags), suggested from the rest of the list */}
              <div className="yf" style={themeVars(C)}>
                <TagInput
                  value={form.customTags || []}
                  onChange={tags => set('customTags', tags)}
                  entries={myList.entries}
                />
              </div>

              <div>
                <label htmlFor={fid('review')} style={lbl}>{runeMark('ᚾ')} Review / Notes</label>
                <textarea id={fid('review')} value={form.review} onChange={(e) => set('review', e.target.value)} {...focusProps('review')} placeholder="Your thoughts on this drama…" style={{ ...inputStyle('review'), resize: 'vertical', minHeight: 96, fontFamily: FONT.story, fontSize: 16, lineHeight: 1.55 }} />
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
