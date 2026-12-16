import { useState, useEffect, useCallback, useId, useRef } from 'react'
import axios from 'axios'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'
import { useIsCompact } from '../../hooks/useMediaQuery'
import { detectDramaType } from '../../utils/tmdbSearch'
import { withCache } from '../../utils/apiCache'
import { C, FONT, TYPE_COLOR, STATUS_COLOR } from './theme'
import { Filigree, RuneStone, SerpentEmblem, KnotRule } from './ornaments'
import { clickable } from './a11y'

const TMDB_BASE = '/api/tmdb'
const IMG_BASE  = 'https://image.tmdb.org/t/p'
const API       = '/api/media/drama'

// Runes per status. On Hold uses Isa (ice: frozen in place).
const STATUS_CONFIG = {
  'Watching':      { color: STATUS_COLOR.Watching,         rune: 'ᚹ' },
  'Completed':     { color: STATUS_COLOR.Completed,        rune: 'ᚲ' },
  'Dropped':       { color: STATUS_COLOR.Dropped,          rune: 'ᛞ' },
  'Plan to Watch': { color: STATUS_COLOR['Plan to Watch'], rune: 'ᛈ' },
  'On Hold':       { color: STATUS_COLOR['On Hold'],       rune: 'ᛁ' },
}
const STATUSES = Object.keys(STATUS_CONFIG)

// ── Helpers ───────────────────────────────────────────────────────────────────
// Shared detection; the backend enum has no generic 'Drama', so fall back to Kdrama.
function detectType(item) {
  const type = detectDramaType(item)
  return type === 'Drama' ? 'Kdrama' : type
}

function typeColor(type) { return TYPE_COLOR[type] || C.primary }

function myRatingColor(r) {
  if (!r) return C.textDim
  if (r >= 8) return C.gold
  if (r >= 6) return C.primary
  if (r >= 4) return C.aurora
  return C.red
}

function formatDate(iso) {
  if (!iso) return null
  // Stored dates are UTC midnight — format in UTC so they don't shift a day
  return new Date(iso).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'UTC' })
}

// TMDB air dates are plain 'YYYY-MM-DD' strings
function formatAirDate(str) {
  if (!str) return null
  const d = new Date(`${str}T00:00:00Z`)
  if (Number.isNaN(d.getTime())) return str
  return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'UTC' })
}

// The show plus its cast, images, videos and keywords in ONE TMDB request
// (append_to_response) instead of five. Kept in memory for 10 minutes so
// going back and forth between titles doesn't refetch.
const DETAIL_TTL = 10 * 60 * 1000
const fetchDrama = id =>
  withCache(`tmdb:tv:${id}`, DETAIL_TTL, async () => {
    const r = await fetch(`${TMDB_BASE}?path=tv/${id}&append_to_response=credits,images,videos,keywords`)
    const body = await r.json().catch(() => null)
    if (!r.ok || !body?.id) throw new Error(`Failed to load tv/${id}`)
    return body
  })

// ── Shared UI ─────────────────────────────────────────────────────────────────

function SectionDivider({ title, rune, right }) {
  return (
    <div style={{ marginBottom: 24 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
        {rune && <RuneStone rune={rune} color={C.gold} size={30} />}
        <h3 style={{ fontFamily: FONT.display, fontSize: 14, fontWeight: 700, letterSpacing: '0.3em', color: C.text, margin: 0, textTransform: 'uppercase' }}>
          {title}
        </h3>
        <div style={{ flex: 1 }} />
        {right && <span style={{ fontSize: 11, color: C.textMuted, fontFamily: FONT.display, letterSpacing: '0.12em' }}>{right}</span>}
      </div>
      <KnotRule color={C.gold} style={{ marginTop: 12 }} />
    </div>
  )
}

function Panel({ children, style, accent = C.gold }) {
  return (
    <div style={{
      position: 'relative', borderRadius: 16,
      background: 'linear-gradient(180deg, rgba(21,35,46,0.72), rgba(14,24,32,0.6))',
      border: '1px solid rgba(255,255,255,0.07)',
      boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.05)',
      ...style,
    }}>
      <Filigree color={accent} size={12} opacity={0.45} />
      {children}
    </div>
  )
}

const tinyLabel = { fontSize: 9.5, letterSpacing: '0.28em', color: C.textMuted, fontFamily: FONT.display, fontWeight: 600, textTransform: 'uppercase', marginBottom: 6 }

const placeholder = (size = 30) => (
  <div style={{ width: '100%', height: '100%', display: 'grid', placeItems: 'center', background: `radial-gradient(circle at 50% 40%, ${C.surfaceHover}, ${C.bg})` }}>
    <SerpentEmblem size={size} color={C.textDim} strokeWidth={1.2} />
  </div>
)

const shimmerBg = {
  background: `linear-gradient(110deg, ${C.surface} 30%, ${C.surfaceHover} 50%, ${C.surface} 70%)`,
  backgroundSize: '200% 100%', animation: 'shimmer 1.6s infinite',
}

function SkeletonBlock({ w = '100%', h = '16px', style = {} }) {
  return <div style={{ width: w, height: h, borderRadius: 8, ...shimmerBg, ...style }} />
}

function Spinner({ isCompact }) {
  return (
    <div style={{ padding: '0 0 60px' }}>
      <SkeletonBlock w="120px" h="14px" style={{ marginBottom: 36 }} />
      <div style={{ display: 'flex', gap: isCompact ? 24 : 52, flexWrap: 'wrap', marginBottom: 60, justifyContent: isCompact ? 'center' : 'flex-start' }}>
        <SkeletonBlock w={isCompact ? '200px' : '250px'} h={isCompact ? '290px' : '360px'} style={{ flexShrink: 0, borderRadius: 16 }} />
        <div style={{ flex: 1, minWidth: isCompact ? 0 : 280, width: isCompact ? '100%' : 'auto', display: 'flex', flexDirection: 'column', gap: 18 }}>
          <div style={{ display: 'flex', gap: 8 }}>
            <SkeletonBlock w="80px" h="26px" />
            <SkeletonBlock w="80px" h="26px" />
          </div>
          <SkeletonBlock w="70%" h="44px" />
          <SkeletonBlock w="40%" h="20px" />
          <div style={{ display: 'flex', gap: 36 }}>
            <SkeletonBlock w="80px" h="60px" />
            <SkeletonBlock w="80px" h="60px" />
          </div>
          <div style={{ display: 'flex', gap: 7, flexWrap: 'wrap' }}>
            {[90, 70, 110, 80].map((w, i) => <SkeletonBlock key={i} w={`${w}px`} h="26px" />)}
          </div>
        </div>
      </div>
      <SkeletonBlock w="160px" h="14px" style={{ marginBottom: 16 }} />
      <SkeletonBlock w="100%" h="90px" style={{ marginBottom: 56 }} />
      <SkeletonBlock w="100px" h="14px" style={{ marginBottom: 16 }} />
      <div style={{ display: 'grid', gridTemplateColumns: `repeat(auto-fill, minmax(${isCompact ? 96 : 112}px, 1fr))`, gap: '18px 14px' }}>
        {Array.from({ length: isCompact ? 6 : 12 }).map((_, i) => (
          <div key={i} style={{ display: 'flex', flexDirection: 'column', gap: 7 }}>
            <SkeletonBlock h="0" style={{ aspectRatio: '3 / 4', height: 'auto', borderRadius: 12 }} />
            <SkeletonBlock w="80%" h="12px" />
            <SkeletonBlock w="60%" h="10px" />
          </div>
        ))}
      </div>
    </div>
  )
}

// ── Rating slider ─────────────────────────────────────────────────────────────
function RatingSlider({ value, onChange, isCompact }) {
  const [hovered, setHovered] = useState(null)
  const steps = []
  for (let i = 1; i <= 10; i += 0.5) steps.push(i)
  const display = hovered !== null ? hovered : value

  return (
    <div>
      <div style={{ display: 'flex', alignItems: 'baseline', gap: 6, marginBottom: 14 }}>
        <span style={{ fontFamily: FONT.display, fontSize: 44, fontWeight: 700, color: myRatingColor(display), lineHeight: 1, transition: 'color .15s', textShadow: display ? `0 0 24px ${myRatingColor(display)}55` : 'none' }}>
          {display || '—'}
        </span>
        <span style={{ fontSize: 13, color: C.textDim, fontFamily: FONT.display }}>/10</span>
      </div>
      <div role="group" aria-label="My rating" style={{ display: 'flex', gap: isCompact ? 2 : 3, width: '100%' }}>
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
              onMouseEnter={() => setHovered(step)}
              onMouseLeave={() => setHovered(null)}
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
                <span style={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', fontSize: isCompact ? 8 : 10, fontFamily: FONT.display, color: lit ? C.bg : C.textDim, fontWeight: 700 }}>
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
          onClick={() => onChange(null)}
          style={{ marginTop: 10, fontSize: 10, letterSpacing: '0.15em', color: C.textMuted, background: 'transparent', border: 'none', cursor: 'pointer', fontFamily: FONT.display, padding: '4px 0' }}
          onMouseEnter={(e) => { e.currentTarget.style.color = C.red }}
          onMouseLeave={(e) => { e.currentTarget.style.color = C.textMuted }}
        >× Clear rating</button>
      )}
    </div>
  )
}

// ── Times-watched stepper ─────────────────────────────────────────────────────
function Stepper({ value, onChange, min = 0, labelId }) {
  const btnStyle = {
    width: 40, height: 40, borderRadius: '50%', flexShrink: 0,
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
function AddToListModal({ tmdbData, existingEntry, onClose, onSaved, onDeleted, isCompact }) {
  const type   = detectType(tmdbData)
  const year   = tmdbData.first_air_date ? tmdbData.first_air_date.split('-')[0] : null
  const poster = tmdbData.poster_path ? `${IMG_BASE}/w500${tmdbData.poster_path}` : ''
  const title  = tmdbData.name || tmdbData.original_name || ''
  const uid    = useId()
  const fid    = name => `${uid}-${name}`

  const buildDefault = () => ({
    tmdbId:        tmdbData.id,
    title,
    coverImage:    poster,
    status:        'Plan to Watch',
    type,
    format:        'Series',
    rating:        null,
    episodes:      { current: 0, total: tmdbData.number_of_episodes || null },
    year:          year ? parseInt(year, 10) : null,
    genres:        (tmdbData.genres || []).map(g => g.name),
    review:        '',
    rewatchCount:  0,
    dateStarted:   null,
    dateCompleted: null,
    platforms:     [],
    customTags:    [],
  })

  const [form, setForm]             = useState(existingEntry || buildDefault())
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
  const coverSrc = coverOverride || form.coverImage

  // Escape closes; the page behind doesn't scroll while the form is open
  useEffect(() => {
    const onKey = e => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', onKey)
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => { window.removeEventListener('keydown', onKey); document.body.style.overflow = prev }
  }, [onClose])

  // Setting status to Completed maxes out the episode count and defaults
  // times-watched to at least 1 — never downgrades an existing higher count.
  const setStatus = (newStatus) => {
    setForm((f) => {
      const next = { ...f, status: newStatus }
      if (newStatus === 'Completed') {
        if (f.episodes?.total) next.episodes = { ...f.episodes, current: f.episodes.total }
        if (!f.rewatchCount || f.rewatchCount < 1) next.rewatchCount = 1
      }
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
    if (!form.title.trim()) { setError('Title is required'); return }
    const cur = form.episodes?.current, tot = form.episodes?.total
    if (cur != null && tot != null && cur > tot) { setError('Episodes watched can’t be more than the total'); return }
    if (form.dateStarted && form.dateCompleted && form.dateCompleted.slice(0, 10) < form.dateStarted.slice(0, 10)) {
      setError('Completion date is before the start date'); return
    }
    setError(''); setSaving(true)
    try {
      const payload = { ...form, coverImage: coverSrc, rating: form.rating ? Number(form.rating) : null }
      if (existingEntry?._id) {
        await axios.put(`${API}/${existingEntry._id}`, payload)
      } else {
        await axios.post(API, payload)
      }
      onSaved()
    } catch (err) {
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

  return (
    <>
      <style>{`
        .mid-modal input[type=number]::-webkit-inner-spin-button,
        .mid-modal input[type=number]::-webkit-outer-spin-button { -webkit-appearance: none; margin: 0; }
        .mid-modal::-webkit-scrollbar { width: 6px; }
        .mid-modal::-webkit-scrollbar-thumb { background: rgba(238,199,114,.25); border-radius: 6px; }
      `}</style>
      <div
        onClick={(e) => { if (e.target === e.currentTarget) onClose() }}
        style={{
          position: 'fixed', inset: 0, zIndex: 500,
          background: 'rgba(3,7,10,0.86)',
          display: 'flex', alignItems: isCompact ? 'flex-end' : 'center', justifyContent: 'center',
          padding: isCompact ? '64px 0 0' : '88px 24px 24px',
        }}
      >
        <div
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
              type="button" onClick={onClose} aria-label="Close"
              style={{ width: 38, height: 38, borderRadius: '50%', background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.08)', color: C.textMuted, fontSize: 20, cursor: 'pointer', lineHeight: 1 }}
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
                  ? <img src={coverSrc} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                  : placeholder(32)
                }
              </div>
              <div style={{ width: 170 }}>
                <label htmlFor={fid('cover')} style={lbl}>{runeMark('ᛈ')} Cover URL</label>
                <input
                  id={fid('cover')}
                  placeholder="Paste image URL…"
                  value={coverOverride}
                  onChange={(e) => setCover(e.target.value)}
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
                          minHeight: 38, padding: '0 14px', borderRadius: 999, cursor: 'pointer',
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
                <div id={fid('episodes')} style={lbl}>{runeMark('ᚹ')} Episodes</div>
                <div role="group" aria-labelledby={fid('episodes')} style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
                  <input type="number" min="0" aria-label="Episodes watched" placeholder="Watched" value={form.episodes?.current ?? ''} onChange={(e) => setEp('current', e.target.value)} {...focusProps('epCurrent')} style={{ ...inputStyle('epCurrent'), width: 96, textAlign: 'center' }} />
                  <span style={{ color: C.textDim, fontSize: 16 }}>/</span>
                  <input type="number" min="0" aria-label="Total episodes" placeholder="Total" value={form.episodes?.total ?? ''} onChange={(e) => setEp('total', e.target.value)} {...focusProps('epTotal')} style={{ ...inputStyle('epTotal'), width: 96, textAlign: 'center' }} />
                  {form.episodes?.total > 0 && (
                    <button type="button" onClick={() => setEp('current', String(form.episodes.total))}
                      aria-label={`Mark all ${form.episodes.total} episodes watched`}
                      style={{ fontFamily: FONT.display, fontSize: 10, letterSpacing: '0.14em', color: C.primary, background: 'none', border: 'none', cursor: 'pointer', padding: '8px 4px' }}>
                      ALL
                    </button>
                  )}
                </div>
              </div>

              <div>
                <div id={fid('rewatch')} style={lbl}>{runeMark('ᚲ')} No. of Times Watched</div>
                <Stepper labelId={fid('rewatch')} value={form.rewatchCount} onChange={(v) => set('rewatchCount', v)} />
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
                      <button type="button" aria-label={`Remove ${p.name}`} onClick={() => removePlat(i)} style={{ width: 30, height: 30, flexShrink: 0, background: 'none', border: 'none', color: C.red, cursor: 'pointer', fontSize: 16 }}>×</button>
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
              <button type="button" onClick={onClose} style={{ ...pill(C.textMuted, false), background: 'transparent', borderColor: 'rgba(255,255,255,0.12)' }}>Cancel</button>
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

// ── Portrait card (cast) ──────────────────────────────────────────────────────
function PortraitCard({ image, name, sub, subColor, badge, accent = C.primary, italicSub }) {
  const [hov, setHov] = useState(false)
  return (
    <div onMouseEnter={() => setHov(true)} onMouseLeave={() => setHov(false)}
      style={{ minWidth: 0, transform: hov ? 'translateY(-5px)' : 'none', transition: 'transform .4s cubic-bezier(.16,1,.3,1)' }}
    >
      <div style={{ aspectRatio: '3 / 4', background: C.surface, borderRadius: 12, border: `1px solid ${hov ? accent + '88' : 'rgba(255,255,255,0.06)'}`, overflow: 'hidden', position: 'relative', transition: 'border-color .25s, box-shadow .25s', boxShadow: hov ? `0 14px 34px rgba(0,0,0,0.6), 0 0 20px ${accent}22` : '0 6px 16px rgba(0,0,0,0.35)' }}>
        {image ? <img src={image} alt="" loading="lazy" style={{ width: '100%', height: '100%', objectFit: 'cover' }} /> : placeholder(26)}
        {badge && (
          <div style={{ position: 'absolute', bottom: 7, left: 7, padding: '2px 8px', borderRadius: 999, background: C.veil, border: `1px solid ${accent}66`, fontSize: 8.5, color: accent, fontFamily: FONT.display, fontWeight: 600, letterSpacing: '0.12em' }}>{badge}</div>
        )}
        <div style={{ opacity: hov ? 1 : 0, transition: 'opacity .25s' }}><Filigree color={accent} size={9} opacity={0.9} /></div>
      </div>
      <div style={{ marginTop: 8, fontSize: 12, fontWeight: 600, color: hov ? C.text : C.textMuted, transition: 'color .2s', lineHeight: 1.3, overflow: 'hidden', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical' }}>
        {name}
      </div>
      {sub && (
        <div style={{ fontSize: italicSub ? 13 : 10, color: subColor || C.textDim, marginTop: 3, lineHeight: 1.3, overflow: 'hidden', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', fontStyle: italicSub ? 'italic' : 'normal', fontFamily: italicSub ? FONT.story : FONT.display, letterSpacing: italicSub ? 0 : '0.05em' }}>
          {sub}
        </div>
      )}
    </div>
  )
}

// TMDB cast: the actor's portrait, with the role they play underneath
function CastCard({ person }) {
  return (
    <PortraitCard
      image={person.profile_path ? `${IMG_BASE}/w185${person.profile_path}` : null}
      name={person.name}
      sub={person.character} italicSub
      accent={C.primary}
    />
  )
}

// ── Lightbox ──────────────────────────────────────────────────────────────────
function Lightbox({ src, onClose }) {
  useEffect(() => {
    const onKey = e => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', onKey)
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => { window.removeEventListener('keydown', onKey); document.body.style.overflow = prev }
  }, [onClose])

  return (
    <div
      role="dialog" aria-modal="true" aria-label="Image preview"
      onClick={onClose}
      style={{ position: 'fixed', inset: 0, zIndex: 999, background: 'rgba(3,7,10,0.96)', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'zoom-out', padding: 16, animation: 'fadeIn .25s ease' }}
    >
      <button
        type="button" onClick={onClose} aria-label="Close image"
        style={{ position: 'absolute', top: 16, right: 16, width: 42, height: 42, borderRadius: '50%', background: 'rgba(255,255,255,0.06)', border: `1px solid ${C.borderGold}`, color: C.text, fontSize: 22, cursor: 'pointer', lineHeight: 1 }}
      >×</button>
      <img src={src} alt="" style={{ maxWidth: '100%', maxHeight: '90vh', objectFit: 'contain', borderRadius: 12, border: `1px solid ${C.borderGold}`, boxShadow: '0 30px 90px rgba(0,0,0,0.8)' }} />
    </div>
  )
}

// ── Image grid ────────────────────────────────────────────────────────────────
function ImageTile({ img, isBack, index, onOpen }) {
  const [hov, setHov] = useState(false)
  return (
    <div
      {...clickable(() => onOpen(`${IMG_BASE}/original${img.file_path}`))}
      aria-label={`Open ${isBack ? 'backdrop' : 'poster'} ${index + 1}`}
      onMouseEnter={() => setHov(true)} onMouseLeave={() => setHov(false)}
      style={{ aspectRatio: isBack ? '16 / 9' : '2 / 3', overflow: 'hidden', position: 'relative', cursor: 'zoom-in', borderRadius: 10, background: C.surface, border: `1px solid ${hov ? C.primary + '77' : 'rgba(255,255,255,0.06)'}`, transition: 'border-color .25s', boxShadow: '0 6px 16px rgba(0,0,0,0.35)' }}
    >
      <img
        src={`${IMG_BASE}/${isBack ? 'w300' : 'w154'}${img.file_path}`} alt="" loading="lazy"
        style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block', transform: hov ? 'scale(1.05)' : 'scale(1)', transition: 'transform .5s cubic-bezier(.16,1,.3,1)' }}
      />
      <div style={{ opacity: hov ? 1 : 0, transition: 'opacity .25s' }}><Filigree color={C.primary} size={8} opacity={0.9} /></div>
    </div>
  )
}

function ImageGrid({ images, type = 'backdrop', isCompact }) {
  const [lightbox, setLightbox] = useState(null)
  const [showAll, setShowAll]   = useState(false)
  const isBack  = type === 'backdrop'
  const visible = showAll ? images : images.slice(0, 6)
  const minCol  = isBack ? (isCompact ? 140 : 200) : (isCompact ? 90 : 110)
  const closeLightbox = useCallback(() => setLightbox(null), [])

  return (
    <div>
      <div style={{ display: 'grid', gridTemplateColumns: `repeat(auto-fill, minmax(${minCol}px, 1fr))`, gap: 10 }}>
        {visible.map((img, i) => (
          <ImageTile key={img.file_path || i} img={img} isBack={isBack} index={i} onOpen={setLightbox} />
        ))}
      </div>
      {images.length > 6 && (
        <button
          type="button"
          onClick={() => setShowAll(s => !s)}
          aria-expanded={showAll}
          style={{ marginTop: 16, fontFamily: FONT.display, fontSize: 11, fontWeight: 600, letterSpacing: '0.2em', color: C.primary, background: C.primarySoft, border: `1px solid ${C.primary}44`, borderRadius: 999, padding: '0 22px', minHeight: 40, cursor: 'pointer', transition: 'border-color .2s' }}
          onMouseEnter={e => { e.currentTarget.style.borderColor = C.primary }}
          onMouseLeave={e => { e.currentTarget.style.borderColor = C.primary + '44' }}
        >{showAll ? '▲ Show Less' : `▼ Show All ${images.length}`}</button>
      )}
      {lightbox && <Lightbox src={lightbox} onClose={closeLightbox} />}
    </div>
  )
}

// ── Trailer section ───────────────────────────────────────────────────────────
function TrailerSection({ videos, isCompact }) {
  const trailers = (videos || []).filter(v => v.site === 'YouTube')
  const [activeKey, setActiveKey] = useState(trailers[0]?.key ?? null)
  const [playing, setPlaying]     = useState(false)
  if (!trailers.length) return <div style={{ color: C.textDim, fontSize: 13 }}>No trailers available</div>

  const featured = trailers.find(v => v.key === activeKey) || trailers[0]
  const thumb = `https://img.youtube.com/vi/${featured.key}/hqdefault.jpg`

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div style={{ width: isCompact ? '100%' : 640, maxWidth: '100%', aspectRatio: '16 / 9', borderRadius: 16, overflow: 'hidden', position: 'relative', border: `1px solid ${C.borderGold}`, boxShadow: '0 18px 44px rgba(0,0,0,0.55)', background: C.bg }}>
        {!playing ? (
          <button type="button" onClick={() => setPlaying(true)} aria-label={`Play trailer: ${featured.name}`} style={{ position: 'absolute', inset: 0, padding: 0, border: 'none', cursor: 'pointer', background: C.bg }}>
            <img src={thumb} alt="" loading="lazy" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
            <span style={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', background: 'radial-gradient(circle, rgba(3,7,10,0.2), rgba(3,7,10,0.65))' }}>
              <span style={{ width: 62, height: 62, borderRadius: '50%', display: 'grid', placeItems: 'center', background: `linear-gradient(135deg, ${C.gold}, #D9A856)`, boxShadow: `0 0 0 8px ${C.gold}22, 0 0 30px ${C.gold}66` }}>
                <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.5v13l11-6.5z" fill={C.bg} /></svg>
              </span>
            </span>
            <span style={{ position: 'absolute', left: 14, right: 14, bottom: 12, textAlign: 'left', fontSize: 12, color: C.text, fontFamily: FONT.display, letterSpacing: '0.06em', textShadow: '0 1px 8px rgba(0,0,0,0.8)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {featured.name}
            </span>
          </button>
        ) : (
          <iframe
            key={featured.key}
            src={`https://www.youtube.com/embed/${featured.key}?autoplay=1`}
            style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', border: 'none' }}
            allow="autoplay; encrypted-media" allowFullScreen title={featured.name || 'Trailer'}
          />
        )}
      </div>

      {/* Other trailers */}
      {trailers.length > 1 && (
        <div className="hide-scroll" style={{ display: 'flex', gap: 12, overflowX: 'auto', paddingBottom: 6, maxWidth: '100%' }}>
          {trailers.map(v => {
            const on = v.key === featured.key
            return (
              <button
                key={v.key} type="button" aria-pressed={on}
                onClick={() => { setActiveKey(v.key); setPlaying(true) }}
                style={{ flexShrink: 0, width: isCompact ? 150 : 190, padding: 0, background: 'none', border: 'none', cursor: 'pointer', textAlign: 'left' }}
              >
                <div style={{ position: 'relative', aspectRatio: '16 / 9', borderRadius: 10, overflow: 'hidden', border: `1px solid ${on ? C.gold : 'rgba(255,255,255,0.08)'}`, transition: 'border-color .2s', background: C.surface }}>
                  <img src={`https://img.youtube.com/vi/${v.key}/mqdefault.jpg`} alt="" loading="lazy" style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block', opacity: on ? 1 : 0.75, transition: 'opacity .2s' }} />
                  <span style={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center' }}>
                    <span style={{ width: 30, height: 30, borderRadius: '50%', display: 'grid', placeItems: 'center', background: on ? C.gold : 'rgba(3,7,10,0.7)', border: `1px solid ${C.gold}88` }}>
                      <svg width="12" height="12" viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.5v13l11-6.5z" fill={on ? C.bg : C.gold} /></svg>
                    </span>
                  </span>
                </div>
                <div style={{ marginTop: 6, fontSize: 11, color: on ? C.gold : C.textMuted, lineHeight: 1.3, overflow: 'hidden', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical' }}>{v.name}</div>
              </button>
            )
          })}
        </div>
      )}
    </div>
  )
}

// ── A metric in the hero (score, votes…) ─────────────────────────────────────
function HeroStat({ label, rune, children, sub }) {
  return (
    <div style={{ minWidth: 0 }}>
      <div style={{ ...tinyLabel, display: 'flex', alignItems: 'center', gap: 6 }}>
        <span aria-hidden="true" style={{ color: C.gold }}>{rune}</span>{label}
      </div>
      {children}
      {sub && <div style={{ fontSize: 11, color: C.textDim, marginTop: 4 }}>{sub}</div>}
    </div>
  )
}

// ── Main InfoPage ─────────────────────────────────────────────────────────────
// The shell passes the TMDB id; older callers name it `tmdbId`, newer ones
// pass it as `anilistId` like the other realms' shells — accept either.
export default function InfoPage({ tmdbId: tmdbIdProp, anilistId, onBack }) {
  const tmdbId = tmdbIdProp ?? anilistId
  const navigate = useNavigate()
  const { user } = useAuth()
  const isCompact = useIsCompact()
  const trailerSectionRef = useRef(null)

  const [data, setData]         = useState(null)
  const [credits, setCredits]   = useState(null)
  const [images, setImages]     = useState(null)
  const [videos, setVideos]     = useState(null)
  const [keywords, setKeywords] = useState([])
  const [existing, setExisting] = useState(null)
  const [loading, setLoading]   = useState(true)
  const [showModal,    setShowModal]    = useState(false)
  const [showAllCast,  setShowAllCast]  = useState(false)
  const [showTrailers, setShowTrailers] = useState(false)
  const [synopsisOpen, setSynopsisOpen] = useState(false)

  // Used both inside the load effect and after modal saves. Skips the list
  // lookup entirely when nobody is signed in.
  const fetchExisting = useCallback(async (tmdbIdToMatch, isCancelled = () => false) => {
    if (!user) { setExisting(null); return }
    try {
      const r = await axios.get(API, { params: { tmdbId: tmdbIdToMatch } })
      if (isCancelled()) return
      setExisting(Array.isArray(r.data) ? (r.data[0] ?? null) : null)
    } catch {
      // list lookup failed — the page still works without it
    }
  }, [user])

  // The shell keys this page by id, so a new drama always remounts with
  // fresh state — no manual reset needed here.
  useEffect(() => {
    if (!tmdbId) return
    let cancelled = false
    window.scrollTo({ top: 0, behavior: 'instant' })

    fetchDrama(tmdbId)
      .then(async d => {
        if (cancelled) return
        setData(d)
        setCredits(d.credits || null)
        setImages(d.images || null)
        setVideos(d.videos || null)
        setKeywords((d.keywords?.results || []).slice(0, 20))
        await fetchExisting(d.id, () => cancelled)
      })
      .catch(err => { if (!cancelled) console.error('InfoPage fetch error:', err) })
      .finally(() => { if (!cancelled) setLoading(false) })

    return () => { cancelled = true }
  }, [tmdbId, fetchExisting])

  const closeModal = useCallback(() => setShowModal(false), [])

  const toggleTrailers = () => {
    const next = !showTrailers
    setShowTrailers(next)
    if (next) {
      setTimeout(() => {
        trailerSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
      }, 60)
    }
  }

  if (!tmdbId || (!loading && !data)) return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 16, padding: '64px 0', textAlign: 'center' }}>
      <SerpentEmblem size={44} color={C.textDim} strokeWidth={1} />
      <div style={{ color: C.textMuted, fontFamily: FONT.story, fontStyle: 'italic', fontSize: 19 }}>The tide carried this tale away. Failed to load drama information.</div>
      {onBack && (
        <button type="button" onClick={onBack} style={{ fontFamily: FONT.display, fontSize: 11, letterSpacing: '0.22em', color: C.gold, background: C.goldSoft, border: `1px solid ${C.borderGold}`, borderRadius: 999, padding: '0 22px', minHeight: 42, cursor: 'pointer' }}>← BACK</button>
      )}
    </div>
  )

  if (loading) return <Spinner isCompact={isCompact} />

  // ── Derived values ──────────────────────────────────────────────────────────
  const type         = detectType(data)
  const tColor       = typeColor(type)
  const backdrop     = data.backdrop_path ? `${IMG_BASE}/w1280${data.backdrop_path}` : null
  const poster       = data.poster_path   ? `${IMG_BASE}/w500${data.poster_path}`    : null
  const year         = data.first_air_date ? data.first_air_date.split('-')[0] : null
  const title        = data.name || data.original_name
  const altTitle     = data.original_name && data.original_name !== data.name ? data.original_name : null
  const tmdbRating   = data.vote_average ? data.vote_average.toFixed(1) : null
  const runtime      = data.episode_run_time?.[0]
  const cast         = credits?.cast || []
  const backdrops    = images?.backdrops || []
  const posters      = images?.posters   || []
  const trailerCount = (videos?.results || []).filter(v => v.site === 'YouTube').length
  const statusCfg    = existing ? (STATUS_CONFIG[existing.status] || {}) : null
  const synopsis     = (data.overview || '').trim()
  const longSynopsis = synopsis.length > 700
  const seasons      = (data.seasons || []).filter(s => s.season_number > 0)
  const isLive       = data.status === 'Returning Series' || data.status === 'In Production'

  const posterW = isCompact ? 200 : 250
  const posterH = isCompact ? 290 : 362

  const heroArt  = backdrop || poster
  const gridCols = `repeat(auto-fill, minmax(${isCompact ? 96 : 112}px, 1fr))`

  const myEpCur   = existing?.episodes?.current ?? 0
  const myEpTotal = existing?.episodes?.total

  const sectionStyle = { marginBottom: isCompact ? 44 : 60 }
  const subLabel = { ...tinyLabel, marginBottom: 12, display: 'flex', gap: 6, alignItems: 'center' }

  const heroBtn = {
    width: posterW, maxWidth: '100%', minHeight: 46, borderRadius: 999,
    fontFamily: FONT.display, fontSize: 11, fontWeight: 700, letterSpacing: '0.18em', textTransform: 'uppercase',
    cursor: 'pointer', transition: 'transform .2s, box-shadow .2s',
    display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 9,
  }
  const lift = { onMouseEnter: (e) => { e.currentTarget.style.transform = 'translateY(-2px)' }, onMouseLeave: (e) => { e.currentTarget.style.transform = 'none' } }

  return (
    <div style={{ animation: 'fadeIn .45s ease' }}>
      {/* Back button */}
      {onBack && (
        <div style={{ marginBottom: 26 }}>
          <button
            type="button"
            onClick={onBack}
            style={{ fontFamily: FONT.display, fontSize: 11, fontWeight: 600, letterSpacing: '0.24em', color: C.textMuted, background: 'rgba(14,24,32,0.6)', border: '1px solid rgba(255,255,255,0.08)', borderRadius: 999, cursor: 'pointer', padding: '0 18px 0 14px', minHeight: 38, display: 'inline-flex', alignItems: 'center', gap: 8, transition: 'all .2s' }}
            onMouseEnter={(e) => { e.currentTarget.style.color = C.gold; e.currentTarget.style.borderColor = C.borderGold }}
            onMouseLeave={(e) => { e.currentTarget.style.color = C.textMuted; e.currentTarget.style.borderColor = 'rgba(255,255,255,0.08)' }}
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M15 5l-7 7 7 7" /></svg>
            BACK
          </button>
        </div>
      )}

      {/* Hero — layered: TMDB backdrop, night-sea wash, then poster + details */}
      <div style={{ position: 'relative', marginBottom: isCompact ? 44 : 64, borderRadius: isCompact ? 18 : 24, overflow: 'hidden', border: `1px solid ${C.borderGold}`, boxShadow: '0 30px 80px rgba(0,0,0,0.5)' }}>
        {heroArt && (
          <div aria-hidden="true" style={{ position: 'absolute', inset: 0 }}>
            <img src={heroArt} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover', objectPosition: 'center 25%', opacity: backdrop ? 0.42 : 0.22, transform: 'scale(1.04)' }} />
          </div>
        )}
        <div aria-hidden="true" style={{ position: 'absolute', inset: 0, background: `linear-gradient(${isCompact ? '180deg' : '90deg'}, rgba(6,12,16,0.55) 0%, rgba(6,12,16,0.82) ${isCompact ? '35%' : '30%'}, rgba(6,12,16,0.94) 100%)` }} />
        <div aria-hidden="true" style={{ position: 'absolute', inset: 0, background: `radial-gradient(70% 60% at 15% 0%, ${tColor}26, transparent 60%), radial-gradient(60% 60% at 100% 100%, ${C.aurora}1c, transparent 60%)` }} />
        <Filigree color={C.gold} size={18} opacity={0.65} inset={12} />

        <div style={{
          position: 'relative', zIndex: 1,
          display: 'flex',
          gap: isCompact ? 22 : 52,
          alignItems: isCompact ? 'center' : 'flex-start',
          flexDirection: isCompact ? 'column' : 'row',
          padding: isCompact ? '28px 18px 26px' : '48px 52px 48px',
        }}>

          {/* Poster + action buttons */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12, alignItems: 'center', flexShrink: 0, maxWidth: '100%' }}>
            <div style={{ position: 'relative', width: posterW, height: posterH, maxWidth: '100%' }}>
              {/* glow halo behind the poster */}
              <div aria-hidden="true" style={{ position: 'absolute', inset: -24, borderRadius: 30, background: `radial-gradient(closest-side, ${tColor}40, transparent)` }} />
              <div style={{ position: 'relative', width: '100%', height: '100%', background: C.surface, borderRadius: 16, border: `1px solid ${tColor}77`, overflow: 'hidden', boxShadow: `0 26px 70px rgba(0,0,0,0.8), 0 0 0 4px rgba(6,12,16,0.6), 0 0 0 5px ${tColor}33` }}>
                {poster ? <img src={poster} alt={title} style={{ width: '100%', height: '100%', objectFit: 'cover' }} /> : placeholder(44)}
                <Filigree color={C.gold} size={14} opacity={0.8} />
              </div>
            </div>

            <button
              type="button"
              onClick={() => { if (!user) { navigate('/profile'); return } setShowModal(true) }}
              style={{
                ...heroBtn,
                marginTop: 2,
                color: existing ? (statusCfg?.color || C.gold) : C.bg,
                background: existing ? `${statusCfg?.color || C.gold}18` : `linear-gradient(135deg, ${C.gold}, #D9A856)`,
                border: `1px solid ${existing ? (statusCfg?.color || C.gold) + '77' : C.gold}`,
                boxShadow: existing ? 'none' : `0 0 28px ${C.gold}44`,
              }}
              {...lift}
            >
              {existing
                ? <><span aria-hidden="true" style={{ fontSize: 14 }}>{statusCfg?.rune}</span> {existing.status} · Edit</>
                : <>+ Add to My List</>}
            </button>

            <button
              type="button"
              onClick={toggleTrailers}
              aria-expanded={showTrailers}
              style={{
                ...heroBtn,
                color: showTrailers ? C.bg : C.primary,
                background: showTrailers ? C.primary : C.primarySoft,
                border: `1px solid ${C.primary}66`,
              }}
              {...lift}
            >
              <svg width="12" height="12" viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.5v13l11-6.5z" fill="currentColor" /></svg>
              Trailers {trailerCount > 0 && <span style={{ fontSize: 10, opacity: 0.75 }}>({trailerCount})</span>}
            </button>
          </div>

          {/* Info column */}
          <div style={{ flex: 1, minWidth: 0, width: isCompact ? '100%' : 'auto', display: 'flex', flexDirection: 'column', gap: 20, alignItems: isCompact ? 'center' : 'stretch', textAlign: isCompact ? 'center' : 'left' }}>

            {/* Badges */}
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', justifyContent: isCompact ? 'center' : 'flex-start' }}>
              <span style={{ fontSize: 10, letterSpacing: '0.18em', color: tColor, padding: '5px 13px', borderRadius: 999, border: `1px solid ${tColor}66`, background: tColor + '14', fontFamily: FONT.display, fontWeight: 700 }}>{type}</span>
              {data.status && (
                <span style={{ fontSize: 10, letterSpacing: '0.15em', color: data.status === 'Ended' ? C.textMuted : C.primary, padding: '5px 13px', borderRadius: 999, border: `1px solid ${data.status === 'Ended' ? 'rgba(255,255,255,0.14)' : C.primary + '55'}`, background: data.status === 'Ended' ? 'transparent' : C.primarySoft, fontFamily: FONT.display, fontWeight: 600, display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                  {isLive && <span aria-hidden="true" style={{ width: 6, height: 6, borderRadius: '50%', background: C.primary, boxShadow: `0 0 8px ${C.primary}` }} />}
                  {data.status}
                </span>
              )}
            </div>

            {/* Title */}
            <div>
              <h2 style={{ fontFamily: FONT.display, fontSize: 'clamp(26px, 3.6vw, 48px)', fontWeight: 700, letterSpacing: '0.04em', color: C.text, margin: 0, lineHeight: 1.12, textShadow: `0 2px 30px rgba(0,0,0,0.6), 0 0 50px ${tColor}22`, overflowWrap: 'anywhere' }}>
                {title}
                {year && <span style={{ fontSize: 'clamp(15px, 1.8vw, 22px)', color: C.gold, fontWeight: 400, marginLeft: 14, letterSpacing: '0.1em', whiteSpace: 'nowrap' }}>({year})</span>}
              </h2>
              {altTitle && (
                <div style={{ fontSize: 19, color: C.textMuted, marginTop: 8, fontStyle: 'italic', fontFamily: FONT.story, overflowWrap: 'anywhere' }}>{altTitle}</div>
              )}
            </div>

            {/* Scores */}
            <div style={{ display: 'flex', gap: isCompact ? 24 : 40, flexWrap: 'wrap', alignItems: 'flex-start', justifyContent: isCompact ? 'center' : 'flex-start' }}>
              {tmdbRating && parseFloat(tmdbRating) > 0 && (
                <HeroStat label="TMDB" rune="ᛏ" sub={data.vote_count > 0 ? `${data.vote_count.toLocaleString()} votes` : null}>
                  <div style={{ display: 'flex', alignItems: 'baseline', gap: 4, justifyContent: isCompact ? 'center' : 'flex-start' }}>
                    <span style={{ fontFamily: FONT.display, fontSize: isCompact ? 34 : 42, fontWeight: 700, color: C.gold, textShadow: `0 0 26px ${C.gold}77`, lineHeight: 1 }}>★ {tmdbRating}</span>
                    <span style={{ fontSize: 12, color: C.textDim }}>/10</span>
                  </div>
                </HeroStat>
              )}
              <HeroStat label="Mine" rune="★" sub={!existing ? 'Not in list' : null}>
                <div style={{ display: 'flex', alignItems: 'baseline', gap: 4, justifyContent: isCompact ? 'center' : 'flex-start' }}>
                  <span style={{ fontFamily: FONT.display, fontSize: isCompact ? 34 : 42, fontWeight: 700, color: myRatingColor(existing?.rating), lineHeight: 1, transition: 'color .3s' }}>
                    {existing?.rating || '—'}
                  </span>
                  <span style={{ fontSize: 12, color: C.textDim }}>/10</span>
                </div>
              </HeroStat>
            </div>

            {/* Seasons / Episodes / Runtime / My Progress */}
            {(data.number_of_seasons > 0 || data.number_of_episodes > 0 || runtime || myEpTotal > 0) && (
              <div style={{ display: 'flex', gap: isCompact ? 22 : 34, flexWrap: 'wrap', justifyContent: isCompact ? 'center' : 'flex-start', paddingTop: 16, borderTop: '1px solid rgba(255,255,255,0.07)', width: isCompact ? '100%' : 'auto' }}>
                {[
                  data.number_of_seasons > 0  && { label: 'Seasons',  value: data.number_of_seasons,  rune: 'ᚢ' },
                  data.number_of_episodes > 0 && { label: 'Episodes', value: data.number_of_episodes, rune: 'ᚹ' },
                  runtime                     && { label: 'Runtime',  value: `${runtime}m`,           rune: 'ᛏ' },
                  myEpTotal > 0 && { label: 'My Progress', value: `${myEpCur}/${myEpTotal}`, rune: 'ᛗ', color: tColor, pct: Math.min(100, (myEpCur / myEpTotal) * 100) },
                ].filter(Boolean).map((item) => (
                  <HeroStat key={item.label} label={item.label} rune={item.rune}>
                    <div style={{ fontSize: 22, fontWeight: 700, color: item.color || C.text, fontFamily: FONT.display }}>{item.value}</div>
                    {item.pct != null && (
                      <div style={{ height: 3, width: 90, margin: isCompact ? '6px auto 0' : '6px 0 0', background: 'rgba(255,255,255,0.08)', borderRadius: 3, overflow: 'hidden' }}>
                        <div style={{ height: '100%', width: `${item.pct}%`, background: `linear-gradient(90deg, ${C.aurora}, ${C.primary})` }} />
                      </div>
                    )}
                  </HeroStat>
                ))}
              </div>
            )}

            {/* Genres */}
            {data.genres?.length > 0 && (
              <div style={{ display: 'flex', gap: 7, flexWrap: 'wrap', justifyContent: isCompact ? 'center' : 'flex-start' }}>
                {data.genres.map((g) => (
                  <span key={g.id} style={{ fontSize: 10.5, letterSpacing: '0.1em', color: C.text, padding: '5px 13px', borderRadius: 999, border: '1px solid rgba(255,255,255,0.1)', background: 'rgba(255,255,255,0.04)', fontFamily: FONT.display }}>
                    {g.name}
                  </span>
                ))}
              </div>
            )}

            {/* Networks */}
            {data.networks?.length > 0 && (
              <div style={{ fontSize: 13, color: C.textDim, letterSpacing: '0.04em', display: 'flex', alignItems: 'baseline', gap: 8, justifyContent: isCompact ? 'center' : 'flex-start', minWidth: 0, maxWidth: '100%' }}>
                <span aria-hidden="true" style={{ color: C.gold, fontFamily: FONT.display, fontSize: 14, flexShrink: 0 }}>ᚾ</span>
                <span style={{ color: C.textMuted, overflowWrap: 'anywhere', minWidth: 0 }}>{data.networks.map(n => n.name).join(' · ')}</span>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Trailers */}
      {showTrailers && (
        <section ref={trailerSectionRef} className="mid-section" style={{ ...sectionStyle, scrollMarginTop: 16 }}>
          <SectionDivider title="Trailers" rune="ᛉ" right={`${trailerCount} available`} />
          <TrailerSection videos={videos?.results} isCompact={isCompact} />
        </section>
      )}

      {/* My Review */}
      {existing?.review && (
        <section className="mid-section" style={sectionStyle}>
          <SectionDivider title="My Review" rune="ᚾ" />
          <Panel style={{ padding: isCompact ? '22px 22px' : '28px 34px' }}>
            <span aria-hidden="true" style={{ position: 'absolute', top: -6, left: 18, fontFamily: FONT.story, fontSize: 70, lineHeight: 1, color: C.gold, opacity: .35 }}>“</span>
            <p style={{ fontSize: 18, color: C.text, lineHeight: 1.7, margin: 0, fontStyle: 'italic', fontFamily: FONT.story, whiteSpace: 'pre-line', overflowWrap: 'anywhere' }}>
              {existing.review}
            </p>
          </Panel>
        </section>
      )}

      {/* Synopsis */}
      {synopsis && (
        <section className="mid-section" style={sectionStyle}>
          <SectionDivider title="Synopsis" rune="ᛊ" />
          <Panel style={{ padding: isCompact ? '22px 22px' : '28px 34px' }}>
            <p style={{
              fontSize: 15.5, color: C.textMuted, lineHeight: 1.9, margin: 0, whiteSpace: 'pre-line', maxWidth: '78ch', overflowWrap: 'anywhere',
              ...(longSynopsis && !synopsisOpen ? { display: '-webkit-box', WebkitLineClamp: 7, WebkitBoxOrient: 'vertical', overflow: 'hidden' } : {}),
            }}>
              {synopsis}
            </p>
            {longSynopsis && (
              <button type="button" onClick={() => setSynopsisOpen(o => !o)} aria-expanded={synopsisOpen}
                style={{ marginTop: 14, fontFamily: FONT.display, fontSize: 10.5, fontWeight: 600, letterSpacing: '0.2em', color: C.gold, background: 'none', border: 'none', cursor: 'pointer', padding: '6px 0' }}>
                {synopsisOpen ? 'SHOW LESS ▲' : 'READ THE FULL SAGA ▼'}
              </button>
            )}
          </Panel>
        </section>
      )}

      {/* Overview */}
      <section className="mid-section" style={sectionStyle}>
        <SectionDivider title="Overview" rune="ᚱ" />
        <div style={{ display: 'flex', flexDirection: 'column', gap: 30 }}>

          {/* TMDB metadata grid */}
          {(() => {
            const rows = [
              { label: 'Status',      value: data.status,                       rune: 'ᛊ' },
              { label: 'First Aired', value: formatAirDate(data.first_air_date), rune: 'ᛞ' },
              { label: 'Last Aired',  value: formatAirDate(data.last_air_date),  rune: 'ᛞ' },
              { label: 'Runtime',     value: runtime ? `${runtime} min/ep` : null, rune: 'ᛏ' },
            ].filter((r) => r.value)
            if (!rows.length) return null
            return (
              <div style={{ display: 'grid', gridTemplateColumns: `repeat(auto-fill, minmax(${isCompact ? 140 : 168}px, 1fr))`, gap: 10 }}>
                {rows.map((row) => (
                  <div key={row.label} style={{ padding: '14px 16px', borderRadius: 12, background: 'rgba(14,24,32,0.6)', border: '1px solid rgba(255,255,255,0.07)', minWidth: 0 }}>
                    <div style={{ ...tinyLabel, display: 'flex', gap: 6 }}>
                      <span aria-hidden="true" style={{ color: C.gold }}>{row.rune}</span>{row.label}
                    </div>
                    <div style={{ fontSize: 14, color: C.text, fontWeight: 600, overflowWrap: 'anywhere' }}>{row.value}</div>
                  </div>
                ))}
              </div>
            )
          })()}

          {/* My entry grid */}
          {existing && (() => {
            const myRows = [
              existing.dateStarted   && { label: 'My Start Date', value: formatDate(existing.dateStarted),   rune: 'ᛞ' },
              existing.dateCompleted && { label: 'My End Date',   value: formatDate(existing.dateCompleted), rune: 'ᛞ' },
              existing.rewatchCount > 0 && { label: 'Times Watched', value: `${existing.rewatchCount}×`,     rune: 'ᚲ' },
              existing.platforms?.length > 0 && { label: 'Watching On', value: existing.platforms.map((p) => p.name).join(', '), rune: 'ᛚ' },
            ].filter(Boolean)
            if (!myRows.length) return null
            return (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                <div style={{ ...tinyLabel, color: C.primary }}>ᛗ My Entry</div>
                <div style={{ display: 'grid', gridTemplateColumns: `repeat(auto-fill, minmax(${isCompact ? 140 : 168}px, 1fr))`, gap: 10 }}>
                  {myRows.map((row) => (
                    <div key={row.label} style={{ padding: '14px 16px', borderRadius: 12, background: `${C.primary}0c`, border: `1px solid ${C.primary}33`, minWidth: 0 }}>
                      <div style={{ ...tinyLabel, color: C.primary, display: 'flex', gap: 6 }}>
                        <span aria-hidden="true">{row.rune}</span>{row.label}
                      </div>
                      <div style={{ fontSize: 14, color: C.text, fontWeight: 600, overflowWrap: 'anywhere' }}>{row.value}</div>
                    </div>
                  ))}
                </div>
              </div>
            )
          })()}

          {/* Seasons breakdown */}
          {seasons.length > 0 && (
            <div>
              <div style={subLabel}><span aria-hidden="true" style={{ color: C.gold }}>ᚢ</span>Seasons Breakdown</div>
              <div style={{ display: 'grid', gridTemplateColumns: `repeat(auto-fill, minmax(${isCompact ? 110 : 130}px, 1fr))`, gap: 10 }}>
                {seasons.map(season => (
                  <div key={season.id} style={{ position: 'relative', padding: '14px 16px', borderRadius: 12, background: 'rgba(14,24,32,0.6)', border: '1px solid rgba(255,255,255,0.07)', minWidth: 0 }}>
                    <Filigree color={C.gold} size={8} opacity={0.35} />
                    <div style={{ ...tinyLabel, letterSpacing: '0.18em' }}>Season {season.season_number}</div>
                    <div style={{ fontSize: 18, fontWeight: 700, color: C.text, fontFamily: FONT.display }}>
                      {season.episode_count} <span style={{ fontSize: 10, color: C.textDim, fontWeight: 400 }}>eps</span>
                    </div>
                    {season.air_date && <div style={{ fontSize: 11, color: C.textDim, marginTop: 3 }}>{season.air_date.split('-')[0]}</div>}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Keywords */}
          {keywords.length > 0 && (
            <div>
              <div style={subLabel}><span aria-hidden="true" style={{ color: C.gold }}>ᚷ</span>Keywords</div>
              <div style={{ display: 'flex', gap: 7, flexWrap: 'wrap' }}>
                {keywords.map(k => (
                  <span key={k.id} style={{ fontSize: 11.5, color: C.textMuted, padding: '4px 11px', borderRadius: 999, border: '1px solid rgba(255,255,255,0.08)', background: 'rgba(14,24,32,0.6)', overflowWrap: 'anywhere' }}>{k.name}</span>
                ))}
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Cast */}
      {cast.length > 0 && (
        <section className="mid-section" style={sectionStyle}>
          <SectionDivider title="Cast" rune="ᛈ" right={`${cast.length} members`} />
          <div style={{ display: 'grid', gridTemplateColumns: gridCols, gap: '18px 14px' }}>
            {(showAllCast ? cast : cast.slice(0, 12)).map((p, i) => <CastCard key={`${p.id}-${i}`} person={p} />)}
          </div>
          {cast.length > 12 && (
            <button
              type="button"
              onClick={() => setShowAllCast((s) => !s)}
              aria-expanded={showAllCast}
              style={{ marginTop: 24, fontFamily: FONT.display, fontSize: 11, fontWeight: 600, letterSpacing: '0.2em', color: C.primary, background: C.primarySoft, border: `1px solid ${C.primary}44`, borderRadius: 999, padding: '0 26px', minHeight: 42, cursor: 'pointer', transition: 'all .2s' }}
              onMouseEnter={(e) => { e.currentTarget.style.borderColor = C.primary }}
              onMouseLeave={(e) => { e.currentTarget.style.borderColor = C.primary + '44' }}
            >{showAllCast ? '▲ Show Less' : `▼ Show All ${cast.length} Cast Members`}</button>
          )}
        </section>
      )}

      {/* Images */}
      {(backdrops.length > 0 || posters.length > 0) && (
        <section className="mid-section" style={sectionStyle}>
          <SectionDivider title="Images" rune="ᛒ" right={`${backdrops.length + posters.length} total`} />
          <div style={{ display: 'flex', flexDirection: 'column', gap: 36 }}>
            {backdrops.length > 0 && (
              <div>
                <div style={subLabel}>
                  <span aria-hidden="true" style={{ color: C.gold }}>ᛒ</span>Backdrops
                  <span style={{ color: C.primary, letterSpacing: '0.1em' }}>({backdrops.length})</span>
                </div>
                <ImageGrid images={backdrops} type="backdrop" isCompact={isCompact} />
              </div>
            )}
            {posters.length > 0 && (
              <div>
                <div style={subLabel}>
                  <span aria-hidden="true" style={{ color: C.gold }}>ᛒ</span>Posters
                  <span style={{ color: C.primary, letterSpacing: '0.1em' }}>({posters.length})</span>
                </div>
                <ImageGrid images={posters} type="poster" isCompact={isCompact} />
              </div>
            )}
          </div>
        </section>
      )}

      {/* Add/Edit modal */}
      {showModal && (
        <AddToListModal
          tmdbData={data}
          existingEntry={existing}
          onClose={closeModal}
          onSaved={() => { setShowModal(false); fetchExisting(data.id) }}
          onDeleted={() => { setShowModal(false); setExisting(null) }}
          isCompact={isCompact}
        />
      )}
    </div>
  )
}
