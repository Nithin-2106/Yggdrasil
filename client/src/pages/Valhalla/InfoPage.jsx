import { useState, useEffect, useCallback, useId } from 'react'
import axios from 'axios'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'
import { useIsCompact } from '../../hooks/useMediaQuery'
import {
  fetchMangaDetail,
  detectMangaType,
  detectMangaFormat,
  getTitle,
  getYear,
  getCover,
  formatScore,
  formatStatus,
} from '../../utils/anilistSearch'
import { C, FONT, TYPE_COLOR, STATUS_COLOR } from './theme'
import { Filigree, RuneStone, ShieldEmblem, KnotRule } from './ornaments'
import { clickable } from './a11y'
import { fetchMangaUpdates } from '../../utils/mangaUpdates'

const API = '/api/media/manga'

// Runes per status. On Hold uses Isa (ice: frozen in place).
const STATUS_CONFIG = {
  'Reading':      { color: STATUS_COLOR.Reading,         rune: 'ᚹ' },
  'Completed':    { color: STATUS_COLOR.Completed,       rune: 'ᚲ' },
  'Dropped':      { color: STATUS_COLOR.Dropped,         rune: 'ᛞ' },
  'Plan to Read': { color: STATUS_COLOR['Plan to Read'], rune: 'ᛈ' },
  'On Hold':      { color: STATUS_COLOR['On Hold'],      rune: 'ᛁ' },
}
const STATUSES = Object.keys(STATUS_CONFIG)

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

function anilistDateToString(dateObj) {
  if (!dateObj?.year) return null
  const { year, month, day } = dateObj
  if (!month) return String(year)
  return new Date(year, month - 1, day || 1)
    .toLocaleDateString('en-GB', { day: day ? '2-digit' : undefined, month: 'short', year: 'numeric' })
}

// AniList descriptions are HTML: keep line breaks, drop tags, decode entities
function cleanDescription(html) {
  if (!html) return ''
  const withBreaks = html.replace(/<br\s*\/?>/gi, '\n')
  const doc = new DOMParser().parseFromString(withBreaks, 'text/html')
  return (doc.body.textContent || '').replace(/\n{3,}/g, '\n\n').trim()
}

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
      background: 'linear-gradient(180deg, rgba(38,26,19,0.72), rgba(26,18,14,0.6))',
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
    <ShieldEmblem size={size} color={C.textDim} strokeWidth={1.2} />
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
      <SkeletonBlock w="100%" h="90px" />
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

// ── Re-read stepper ───────────────────────────────────────────────────────────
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
function AddToListModal({ mangaData, existingEntry, onClose, onSaved, onDeleted, isCompact }) {
  const type   = detectMangaType(mangaData)
  const format = detectMangaFormat(mangaData)
  const year   = getYear(mangaData)
  const cover  = getCover(mangaData)
  const title  = getTitle(mangaData)
  const uid    = useId()
  const fid    = name => `${uid}-${name}`

  const buildDefault = () => ({
    anilistId:    mangaData.id,
    title,
    coverImage:   cover,
    status:       'Plan to Read',
    type, format,
    rating:       null,
    chapters:     { current: 0, total: mangaData.chapters || null },
    year,
    genres:       mangaData.genres || [],
    review:       '',
    rereadCount:  0,
    dateStarted:  null,
    dateCompleted:null,
    platforms:    [],
    customTags:   [],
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
  const setCh = (k, v) => setForm((f) => ({ ...f, chapters: { ...f.chapters, [k]: v === '' ? null : Number(v) } }))
  const coverSrc = coverOverride || form.coverImage

  // Escape closes; the page behind doesn't scroll while the form is open
  useEffect(() => {
    const onKey = e => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', onKey)
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => { window.removeEventListener('keydown', onKey); document.body.style.overflow = prev }
  }, [onClose])

  // Setting status to Completed maxes out the chapter count and defaults
  // the re-read count to at least 1 — never downgrades an existing higher count.
  const setStatus = (newStatus) => {
    setForm((f) => {
      const next = { ...f, status: newStatus }
      if (newStatus === 'Completed') {
        if (f.chapters?.total) next.chapters = { ...f.chapters, current: f.chapters.total }
        if (!f.rereadCount || f.rereadCount < 1) next.rereadCount = 1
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
    const cur = form.chapters?.current, tot = form.chapters?.total
    if (cur != null && tot != null && cur > tot) { setError('Chapters read can’t be more than the total'); return }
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
        .val-modal input[type=number]::-webkit-inner-spin-button,
        .val-modal input[type=number]::-webkit-outer-spin-button { -webkit-appearance: none; margin: 0; }
        .val-modal::-webkit-scrollbar { width: 6px; }
        .val-modal::-webkit-scrollbar-thumb { background: rgba(245,207,120,.25); border-radius: 6px; }
      `}</style>
      <div
        onClick={(e) => { if (e.target === e.currentTarget) onClose() }}
        style={{
          position: 'fixed', inset: 0, zIndex: 500,
          background: 'rgba(7,4,3,0.86)',
          display: 'flex', alignItems: isCompact ? 'flex-end' : 'center', justifyContent: 'center',
          padding: isCompact ? '64px 0 0' : '88px 24px 24px',
        }}
      >
        <div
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
          }}
        >
          {/* Header */}
          <div style={{ padding: isCompact ? '16px 18px 14px' : '20px 28px 16px', borderBottom: `1px solid ${C.borderGold}`, display: 'flex', alignItems: 'center', justifyContent: 'space-between', position: 'sticky', top: 0, background: C.surfaceHover, zIndex: 10, borderRadius: '20px 20px 0 0' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              <RuneStone rune="ᚨ" color={C.gold} size={28} />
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
                <div id={fid('chapters')} style={lbl}>{runeMark('ᚹ')} Chapters</div>
                <div role="group" aria-labelledby={fid('chapters')} style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
                  <input type="number" min="0" aria-label="Chapters read" placeholder="Read" value={form.chapters?.current ?? ''} onChange={(e) => setCh('current', e.target.value)} {...focusProps('chCurrent')} style={{ ...inputStyle('chCurrent'), width: 96, textAlign: 'center' }} />
                  <span style={{ color: C.textDim, fontSize: 16 }}>/</span>
                  <input type="number" min="0" aria-label="Total chapters" placeholder="Total" value={form.chapters?.total ?? ''} onChange={(e) => setCh('total', e.target.value)} {...focusProps('chTotal')} style={{ ...inputStyle('chTotal'), width: 96, textAlign: 'center' }} />
                  {form.chapters?.total > 0 && (
                    <button type="button" onClick={() => setCh('current', String(form.chapters.total))}
                      aria-label={`Mark all ${form.chapters.total} chapters read`}
                      style={{ fontFamily: FONT.display, fontSize: 10, letterSpacing: '0.14em', color: C.primary, background: 'none', border: 'none', cursor: 'pointer', padding: '8px 4px' }}>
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
                <textarea id={fid('review')} value={form.review} onChange={(e) => set('review', e.target.value)} {...focusProps('review')} placeholder="Your thoughts on this title…" style={{ ...inputStyle('review'), resize: 'vertical', minHeight: 96, fontFamily: FONT.story, fontSize: 16, lineHeight: 1.55 }} />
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

// ── Portrait card (characters and staff) ──────────────────────────────────────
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

// Manga characters have no voice actors: the native name sits underneath
function CharacterCard({ edge }) {
  const char = edge.node
  return (
    <PortraitCard
      image={char?.image?.large} name={char?.name?.full}
      sub={char?.name?.native}
      badge={edge.role === 'MAIN' ? 'MAIN' : null}
      accent={C.primary}
    />
  )
}

function StaffCard({ edge }) {
  const person = edge.node
  return <PortraitCard image={person?.image?.large} name={person?.name?.full} sub={edge.role} subColor={C.gold} accent={C.gold} />
}

// ── Relation card ─────────────────────────────────────────────────────────────
function RelationCard({ edge, onOpen }) {
  const [hov, setHov] = useState(false)
  const rel      = edge.node
  const relType  = edge.relationType
  const cover    = rel.coverImage?.large
  const relColor = {
    PREQUEL: C.primary, SEQUEL: C.aurora, ADAPTATION: C.gold,
    SIDE_STORY: C.silver, SPIN_OFF: C.silver, ALTERNATIVE: C.silver, SOURCE: C.crystal,
  }[relType] || C.textMuted
  const canOpen = !!onOpen && !!rel?.id && (rel.type === 'MANGA' || rel.type === 'ANIME')
  const relTitle = rel.title?.english || rel.title?.romaji

  return (
    <div onMouseEnter={() => setHov(true)} onMouseLeave={() => setHov(false)}
      {...clickable(() => onOpen(rel), canOpen)}
      aria-label={canOpen ? `${relType?.replace(/_/g, ' ').toLowerCase()}: ${relTitle}` : undefined}
      style={{ width: 122, flexShrink: 0, borderRadius: 12, transform: hov ? 'translateY(-5px)' : 'none', transition: 'transform .4s cubic-bezier(.16,1,.3,1)', cursor: canOpen ? 'pointer' : 'default' }}
    >
      <div style={{ width: 122, height: 172, background: C.surface, borderRadius: 12, border: `1px solid ${hov ? relColor + '99' : 'rgba(255,255,255,0.06)'}`, overflow: 'hidden', position: 'relative', transition: 'border-color .25s' }}>
        {cover ? <img src={cover} alt="" loading="lazy" style={{ width: '100%', height: '100%', objectFit: 'cover' }} /> : placeholder(24)}
        <div style={{ position: 'absolute', top: 7, left: 7, padding: '2px 8px', borderRadius: 999, background: C.veil, border: `1px solid ${relColor}66`, fontSize: 8.5, color: relColor, fontFamily: FONT.display, fontWeight: 600, letterSpacing: '0.08em' }}>
          {relType?.replace(/_/g, ' ')}
        </div>
        <div style={{ opacity: hov ? 1 : 0, transition: 'opacity .25s' }}><Filigree color={relColor} size={9} opacity={0.9} /></div>
      </div>
      <div style={{ marginTop: 8, fontSize: 12, fontWeight: 600, color: hov ? C.text : C.textMuted, transition: 'color .2s', lineHeight: 1.3, overflow: 'hidden', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical' }}>
        {relTitle}
      </div>
      <div style={{ fontSize: 9.5, color: C.textDim, marginTop: 3, letterSpacing: '0.06em', fontFamily: FONT.display }}>
        {rel.format?.replace(/_/g, ' ')} · {rel.type}
      </div>
    </div>
  )
}

// ── A metric in the hero (score, popularity…) ────────────────────────────────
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

// ── Release Ledger (MangaUpdates) ─────────────────────────────────────────────
// Publishers, English licence, scanlation status and the latest releases,
// which AniList doesn't track. Loads after the page; hidden when MangaUpdates
// has no confident match or can't be reached.
function ledgerDate(ymd) {
  if (!ymd) return null
  const d = new Date(`${ymd.slice(0, 10)}T00:00:00Z`)
  if (Number.isNaN(d.getTime())) return null
  return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'UTC' })
}

function LedgerTile({ label, rune, value, sub, color = C.text }) {
  return (
    <div style={{ padding: '14px 16px', borderRadius: 12, background: 'rgba(26,18,14,0.6)', border: '1px solid rgba(255,255,255,0.07)', minWidth: 0 }}>
      <div style={{ ...tinyLabel, display: 'flex', gap: 6 }}>
        <span aria-hidden="true" style={{ color: C.gold }}>{rune}</span>{label}
      </div>
      <div style={{ fontSize: 14, color, fontWeight: 600, overflowWrap: 'anywhere' }}>{value}</div>
      {sub && <div style={{ fontSize: 11, color: C.textDim, marginTop: 3 }}>{sub}</div>}
    </div>
  )
}

function ReleaseLedger({ media, isCompact, sectionStyle }) {
  const [state, setState] = useState({ id: null, match: null, loading: true })

  useEffect(() => {
    let cancelled = false
    fetchMangaUpdates(media).then(match => {
      if (!cancelled) setState({ id: media.id, match, loading: false })
    })
    return () => { cancelled = true }
  }, [media])

  const loading = state.loading || state.id !== media.id
  const m = loading ? null : state.match

  if (loading) {
    return (
      <section className="val-section" style={sectionStyle} aria-busy="true">
        <SectionDivider title="Release Ledger" rune="ᚲ" right="MangaUpdates" />
        <div style={{ display: 'grid', gridTemplateColumns: `repeat(auto-fill, minmax(${isCompact ? 140 : 168}px, 1fr))`, gap: 10 }}>
          {Array.from({ length: isCompact ? 4 : 6 }).map((_, i) => <SkeletonBlock key={i} h="66px" style={{ borderRadius: 12 }} />)}
        </div>
      </section>
    )
  }
  if (!m) return null

  const original = m.publishers.filter(p => p.type === 'Original')
  const english  = m.publishers.filter(p => p.type === 'English')
  const tiles = [
    m.latestChapter && { label: 'Latest Chapter', rune: 'ᚾ', value: `Ch. ${m.latestChapter}` },
    { label: 'Scanlation', rune: 'ᛊ', value: m.completed ? 'Complete' : 'Ongoing', color: m.completed ? C.green : C.primary },
    { label: 'English Licence', rune: 'ᛚ', value: m.licensed ? 'Licensed' : 'Not licensed', color: m.licensed ? C.green : C.textMuted },
    m.rating != null && { label: 'MU Rating', rune: 'ᛏ', value: `${Number(m.rating).toFixed(2)} / 10`, sub: m.votes ? `${m.votes.toLocaleString()} votes` : null },
    m.rank && { label: 'Rank This Year', rune: 'ᚠ', value: `#${m.rank.toLocaleString()}` },
    m.lists.reading > 0 && { label: 'Reading Lists', rune: 'ᚱ', value: m.lists.reading.toLocaleString(), sub: m.lists.wish ? `${m.lists.wish.toLocaleString()} wish-listed` : null },
  ].filter(Boolean)

  const pill = (text, color) => (
    <span key={text} style={{ fontSize: 11.5, color, padding: '4px 11px', borderRadius: 999, border: `1px solid ${color}44`, background: 'rgba(26,18,14,0.6)' }}>{text}</span>
  )

  return (
    <section className="val-section" style={sectionStyle}>
      <SectionDivider title="Release Ledger" rune="ᚲ" right="MangaUpdates" />
      <div style={{ display: 'flex', flexDirection: 'column', gap: 26 }}>
        <div style={{ display: 'grid', gridTemplateColumns: `repeat(auto-fill, minmax(${isCompact ? 140 : 168}px, 1fr))`, gap: 10 }}>
          {tiles.map(t => <LedgerTile key={t.label} {...t} />)}
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: isCompact ? '1fr' : 'minmax(0,1fr) minmax(0,1.2fr)', gap: isCompact ? 22 : 28 }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 20, minWidth: 0 }}>
            {m.status.length > 0 && (
              <div>
                <div style={{ ...tinyLabel, marginBottom: 10 }}>ᛊ Release Status</div>
                <ul style={{ margin: 0, padding: 0, listStyle: 'none', display: 'flex', flexDirection: 'column', gap: 5 }}>
                  {m.status.map(line => (
                    <li key={line} style={{ fontFamily: FONT.story, fontStyle: 'italic', fontSize: 15.5, color: C.textMuted, overflowWrap: 'anywhere' }}>{line}</li>
                  ))}
                </ul>
              </div>
            )}
            {m.anime && (
              <div>
                <div style={{ ...tinyLabel, marginBottom: 8 }}>ᚨ Anime Adapts</div>
                <div style={{ fontSize: 13, color: C.textMuted, overflowWrap: 'anywhere' }}>
                  {[m.anime.start && `From ${m.anime.start}`, m.anime.end && `to ${m.anime.end}`].filter(Boolean).join(' ')}
                </div>
              </div>
            )}
            {(original.length > 0 || english.length > 0) && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                {original.length > 0 && (
                  <div>
                    <div style={{ ...tinyLabel, marginBottom: 8 }}>ᚢ Original Publishers</div>
                    <div style={{ display: 'flex', gap: 7, flexWrap: 'wrap' }}>{original.map(p => pill(p.name, C.gold))}</div>
                  </div>
                )}
                {english.length > 0 && (
                  <div>
                    <div style={{ ...tinyLabel, marginBottom: 8 }}>ᛖ English Publishers</div>
                    <div style={{ display: 'flex', gap: 7, flexWrap: 'wrap' }}>{english.map(p => pill(p.name, C.aurora))}</div>
                  </div>
                )}
              </div>
            )}
          </div>

          {m.releases.length > 0 && (
            <div style={{ minWidth: 0 }}>
              <div style={{ ...tinyLabel, marginBottom: 10 }}>ᚾ Latest Releases</div>
              <Panel accent={C.primary} style={{ padding: '6px 0' }}>
                <ul style={{ margin: 0, padding: 0, listStyle: 'none' }}>
                  {m.releases.map((r, i) => (
                    <li key={`${r.chapter}-${r.date}-${i}`} style={{ display: 'grid', gridTemplateColumns: 'auto minmax(0,1fr) auto', alignItems: 'baseline', gap: 14, padding: '11px 18px', borderTop: i ? '1px solid rgba(255,255,255,0.06)' : 'none' }}>
                      <span style={{ fontFamily: FONT.display, fontSize: 12.5, letterSpacing: '0.08em', color: C.primary, whiteSpace: 'nowrap' }}>
                        {r.volume ? `Vol. ${r.volume} ` : ''}{r.chapter ? `Ch. ${r.chapter}` : '—'}
                      </span>
                      <span style={{ fontSize: 12.5, color: C.textMuted, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={r.groups.join(', ')}>
                        {r.groups.join(', ') || 'Unknown group'}
                      </span>
                      <span style={{ fontSize: 11.5, color: C.textDim, whiteSpace: 'nowrap' }}>{ledgerDate(r.date)}</span>
                    </li>
                  ))}
                </ul>
              </Panel>
            </div>
          )}
        </div>

        {m.url && (
          <div style={{ display: 'flex', alignItems: 'center', gap: 14, flexWrap: 'wrap' }}>
            <a href={m.url} target="_blank" rel="noopener noreferrer"
              style={{ fontSize: 11.5, fontWeight: 600, letterSpacing: '0.1em', color: C.gold, padding: '0 16px', minHeight: 36, display: 'inline-flex', alignItems: 'center', gap: 8, borderRadius: 999, border: `1px solid ${C.borderGold}`, background: C.goldSoft, fontFamily: FONT.display, textDecoration: 'none' }}>
              OPEN ON MANGAUPDATES
              <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M7 17L17 7M9 7h8v8" /></svg>
            </a>
            {m.lastUpdated && <span style={{ fontSize: 11, color: C.textDim }}>Updated {ledgerDate(m.lastUpdated)}</span>}
          </div>
        )}
      </div>
    </section>
  )
}

// ── Main InfoPage ─────────────────────────────────────────────────────────────
export default function InfoPage({ anilistId, onBack, onNavigate }) {
  const navigate = useNavigate()
  const { user } = useAuth()
  const isCompact = useIsCompact()

  const [data,         setData]         = useState(null)
  const [existing,     setExisting]     = useState(null)
  const [loading,      setLoading]      = useState(true)
  const [showModal,    setShowModal]    = useState(false)
  const [showAllChars, setShowAllChars] = useState(false)
  const [showSpoilers, setShowSpoilers] = useState(false)
  const [synopsisOpen, setSynopsisOpen] = useState(false)

  // Used both inside the load effect and after modal saves. Skips the list
  // lookup entirely when nobody is signed in.
  const fetchExisting = useCallback(async (mangaId, isCancelled = () => false) => {
    if (!user) { setExisting(null); return }
    try {
      const r = await axios.get(API, { params: { anilistId: mangaId } })
      if (!isCancelled()) setExisting(r.data?.[0] ?? null)
    } catch {
      // list lookup failed — the page still works without it
    }
  }, [user])

  // The shell keys this page by id (ErrorBoundary key `Info:<id>`), so a new
  // title always remounts with fresh state — no manual reset needed here.
  useEffect(() => {
    if (!anilistId) return
    window.scrollTo({ top: 0, behavior: 'instant' })

    let cancelled = false
    const run = async () => {
      try {
        const d = await fetchMangaDetail(Number(anilistId))
        if (cancelled) return
        setData(d)
        if (d) await fetchExisting(d.id, () => cancelled)
      } catch (err) {
        if (!cancelled) console.error('InfoPage fetch error:', err)
      } finally {
        if (!cancelled) setLoading(false)
      }
    }
    run()
    return () => { cancelled = true }
  }, [anilistId, fetchExisting])

  const closeModal = useCallback(() => setShowModal(false), [])

  if (loading) return <Spinner isCompact={isCompact} />

  if (!data) return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 16, padding: '64px 0', textAlign: 'center' }}>
      <ShieldEmblem size={44} color={C.textDim} strokeWidth={1} />
      <div style={{ color: C.textMuted, fontFamily: FONT.story, fontStyle: 'italic', fontSize: 19 }}>No skald remembers this saga. Failed to load title data.</div>
      {onBack && (
        <button type="button" onClick={onBack} style={{ fontFamily: FONT.display, fontSize: 11, letterSpacing: '0.22em', color: C.gold, background: C.goldSoft, border: `1px solid ${C.borderGold}`, borderRadius: 999, padding: '0 22px', minHeight: 42, cursor: 'pointer' }}>← BACK</button>
      )}
    </div>
  )

  // ── Derived values ──────────────────────────────────────────────────────────
  const type         = detectMangaType(data)
  const tColor       = typeColor(type)
  const year         = getYear(data)
  const cover        = getCover(data)
  const title        = getTitle(data)
  const altTitle     = data.title?.romaji !== title ? data.title?.romaji : null
  const nativeTitle  = data.title?.native || null
  const aniScore     = formatScore(data.averageScore)
  const statusCfg    = existing ? (STATUS_CONFIG[existing.status] || {}) : null
  const synopsis     = cleanDescription(data.description)
  const longSynopsis = synopsis.length > 700

  const posterW = isCompact ? 200 : 250
  const posterH = isCompact ? 290 : 362

  const staffEdges = (data.staff?.edges || []).filter(e =>
    ['Story', 'Art', 'Story & Art', 'Original Story', 'Character Design', 'Original Character Design'].includes(e.role)
  ).slice(0, 8)

  const charEdges = [...(data.characters?.edges || [])]
    .sort((a, b) => {
      const order = { MAIN: 0, SUPPORTING: 1, BACKGROUND: 2 }
      return (order[a.role] ?? 2) - (order[b.role] ?? 2)
    })
    .slice(0, 24)

  const relationEdges = data.relations?.edges || []

  // MANGA relations open in Valhalla; ANIME relations jump to Alfheim's Info page
  const openRelation = (node) => {
    if (!node?.id) return
    if (node.type === 'MANGA') {
      if (onNavigate) onNavigate('Info', String(node.id))
      else navigate(`/valhalla?page=Info&id=${node.id}`)
    } else if (node.type === 'ANIME') navigate(`/alfheim?page=Info&id=${node.id}`)
  }

  const allTags = [...(data.tags || [])].sort((a, b) => (b.rank || 0) - (a.rank || 0))
  const spoilerCount = allTags.filter(t => t.isMediaSpoiler).length
  const tags = allTags.filter((t) => showSpoilers || !t.isMediaSpoiler).slice(0, showSpoilers ? 30 : 20)

  const readLinks = (data.externalLinks || []).filter((l) => l.type === 'STREAMING')
  const heroArt   = data.bannerImage || cover
  const gridCols  = `repeat(auto-fill, minmax(${isCompact ? 96 : 112}px, 1fr))`

  const myChCur   = existing?.chapters?.current ?? 0
  const myChTotal = existing?.chapters?.total

  const sectionStyle = { marginBottom: isCompact ? 44 : 60 }

  return (
    <div style={{ animation: 'fadeIn .45s ease' }}>
      {/* Back button */}
      {onBack && (
        <div style={{ marginBottom: 26 }}>
          <button
            type="button"
            onClick={onBack}
            style={{ fontFamily: FONT.display, fontSize: 11, fontWeight: 600, letterSpacing: '0.24em', color: C.textMuted, background: 'rgba(26,18,14,0.6)', border: '1px solid rgba(255,255,255,0.08)', borderRadius: 999, cursor: 'pointer', padding: '0 18px 0 14px', minHeight: 38, display: 'inline-flex', alignItems: 'center', gap: 8, transition: 'all .2s' }}
            onMouseEnter={(e) => { e.currentTarget.style.color = C.gold; e.currentTarget.style.borderColor = C.borderGold }}
            onMouseLeave={(e) => { e.currentTarget.style.color = C.textMuted; e.currentTarget.style.borderColor = 'rgba(255,255,255,0.08)' }}
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M15 5l-7 7 7 7" /></svg>
            BACK
          </button>
        </div>
      )}

      {/* Hero — layered: banner art, hearth-fire wash, then poster + details */}
      <div style={{ position: 'relative', marginBottom: isCompact ? 44 : 64, borderRadius: isCompact ? 18 : 24, overflow: 'hidden', border: `1px solid ${C.borderGold}`, boxShadow: '0 30px 80px rgba(0,0,0,0.5)' }}>
        {heroArt && (
          <div aria-hidden="true" style={{ position: 'absolute', inset: 0 }}>
            <img src={heroArt} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover', objectPosition: 'center 25%', opacity: data.bannerImage ? 0.42 : 0.22, transform: 'scale(1.04)' }} />
          </div>
        )}
        <div aria-hidden="true" style={{ position: 'absolute', inset: 0, background: `linear-gradient(${isCompact ? '180deg' : '90deg'}, rgba(12,8,6,0.55) 0%, rgba(12,8,6,0.82) ${isCompact ? '35%' : '30%'}, rgba(12,8,6,0.94) 100%)` }} />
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

          {/* Poster + action button */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14, alignItems: 'center', flexShrink: 0 }}>
            <div style={{ position: 'relative', width: posterW, height: posterH }}>
              {/* glow halo behind the poster */}
              <div aria-hidden="true" style={{ position: 'absolute', inset: -24, borderRadius: 30, background: `radial-gradient(closest-side, ${tColor}40, transparent)` }} />
              <div style={{ position: 'relative', width: posterW, height: posterH, background: C.surface, borderRadius: 16, border: `1px solid ${tColor}77`, overflow: 'hidden', boxShadow: `0 26px 70px rgba(0,0,0,0.8), 0 0 0 4px rgba(12,8,6,0.6), 0 0 0 5px ${tColor}33` }}>
                {cover ? <img src={cover} alt={title} style={{ width: '100%', height: '100%', objectFit: 'cover' }} /> : placeholder(44)}
                <Filigree color={C.gold} size={14} opacity={0.8} />
              </div>
            </div>

            <button
              type="button"
              onClick={() => { if (!user) { navigate('/profile'); return } setShowModal(true) }}
              style={{
                width: posterW, minHeight: 46, borderRadius: 999,
                fontFamily: FONT.display, fontSize: 11, fontWeight: 700, letterSpacing: '0.18em', textTransform: 'uppercase',
                color: existing ? (statusCfg?.color || C.gold) : C.bg,
                background: existing ? `${statusCfg?.color || C.gold}18` : `linear-gradient(135deg, ${C.gold}, #D9A84E)`,
                border: `1px solid ${existing ? (statusCfg?.color || C.gold) + '77' : C.gold}`,
                boxShadow: existing ? 'none' : `0 0 28px ${C.gold}44`,
                cursor: 'pointer', transition: 'transform .2s, box-shadow .2s',
                display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 9,
              }}
              onMouseEnter={(e) => { e.currentTarget.style.transform = 'translateY(-2px)' }}
              onMouseLeave={(e) => { e.currentTarget.style.transform = 'none' }}
            >
              {existing
                ? <><span aria-hidden="true" style={{ fontSize: 14 }}>{statusCfg?.rune}</span> {existing.status} · Edit</>
                : <>+ Add to My List</>}
            </button>
          </div>

          {/* Info column */}
          <div style={{ flex: 1, minWidth: 0, width: isCompact ? '100%' : 'auto', display: 'flex', flexDirection: 'column', gap: 20, alignItems: isCompact ? 'center' : 'stretch', textAlign: isCompact ? 'center' : 'left' }}>

            {/* Badges */}
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', justifyContent: isCompact ? 'center' : 'flex-start' }}>
              <span style={{ fontSize: 10, letterSpacing: '0.18em', color: tColor, padding: '5px 13px', borderRadius: 999, border: `1px solid ${tColor}66`, background: tColor + '14', fontFamily: FONT.display, fontWeight: 700 }}>{type}</span>
              {data.status && (
                <span style={{ fontSize: 10, letterSpacing: '0.15em', color: data.status === 'FINISHED' ? C.textMuted : C.primary, padding: '5px 13px', borderRadius: 999, border: `1px solid ${data.status === 'FINISHED' ? 'rgba(255,255,255,0.14)' : C.primary + '55'}`, background: data.status === 'FINISHED' ? 'transparent' : C.primarySoft, fontFamily: FONT.display, fontWeight: 600, display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                  {data.status === 'RELEASING' && <span aria-hidden="true" style={{ width: 6, height: 6, borderRadius: '50%', background: C.primary, boxShadow: `0 0 8px ${C.primary}` }} />}
                  {formatStatus(data.status)}
                </span>
              )}
              {data.countryOfOrigin && (
                <span style={{ fontSize: 10, letterSpacing: '0.15em', color: C.aurora, padding: '5px 13px', borderRadius: 999, border: `1px solid ${C.aurora}55`, background: C.auroraSoft, fontFamily: FONT.display, fontWeight: 600 }}>{data.countryOfOrigin}</span>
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
              {nativeTitle && (
                <div style={{ fontSize: 13, color: C.textDim, marginTop: 4, letterSpacing: '0.06em', overflowWrap: 'anywhere' }}>{nativeTitle}</div>
              )}
            </div>

            {/* Scores */}
            <div style={{ display: 'flex', gap: isCompact ? 24 : 40, flexWrap: 'wrap', alignItems: 'flex-start', justifyContent: isCompact ? 'center' : 'flex-start' }}>
              {aniScore && parseFloat(aniScore) > 0 && (
                <HeroStat label="AniList" rune="ᛏ" sub={data.favourites > 0 ? `${data.favourites.toLocaleString()} favourites` : null}>
                  <div style={{ display: 'flex', alignItems: 'baseline', gap: 4, justifyContent: isCompact ? 'center' : 'flex-start' }}>
                    <span style={{ fontFamily: FONT.display, fontSize: isCompact ? 34 : 42, fontWeight: 700, color: C.gold, textShadow: `0 0 26px ${C.gold}77`, lineHeight: 1 }}>★ {aniScore}</span>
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
              {data.popularity > 0 && (
                <HeroStat label="Readers" rune="ᚱ">
                  <div style={{ fontFamily: FONT.display, fontSize: isCompact ? 26 : 30, fontWeight: 700, color: C.crystal, lineHeight: 1.15 }}>{data.popularity.toLocaleString()}</div>
                </HeroStat>
              )}
            </div>

            {/* Chapters / volumes / progress */}
            {(data.chapters > 0 || data.volumes > 0 || myChTotal > 0) && (
              <div style={{ display: 'flex', gap: isCompact ? 22 : 34, flexWrap: 'wrap', justifyContent: isCompact ? 'center' : 'flex-start', paddingTop: 16, borderTop: '1px solid rgba(255,255,255,0.07)', width: isCompact ? '100%' : 'auto' }}>
                {[
                  data.chapters > 0 && { label: 'Chapters', value: data.chapters, rune: 'ᚹ' },
                  data.volumes  > 0 && { label: 'Volumes',  value: data.volumes,  rune: 'ᚢ' },
                  myChTotal > 0 && { label: 'My Progress', value: `${myChCur}/${myChTotal}`, rune: 'ᛗ', color: tColor, pct: Math.min(100, (myChCur / myChTotal) * 100) },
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
                {data.genres.map((g, i) => (
                  <span key={i} style={{ fontSize: 10.5, letterSpacing: '0.1em', color: C.text, padding: '5px 13px', borderRadius: 999, border: '1px solid rgba(255,255,255,0.1)', background: 'rgba(255,255,255,0.04)', fontFamily: FONT.display }}>
                    {g}
                  </span>
                ))}
              </div>
            )}

            {/* Creators inline */}
            {staffEdges.length > 0 && (
              <div style={{ fontSize: 13, color: C.textDim, letterSpacing: '0.04em', display: 'flex', alignItems: 'baseline', gap: 8, justifyContent: isCompact ? 'center' : 'flex-start', minWidth: 0, maxWidth: '100%' }}>
                <span aria-hidden="true" style={{ color: C.gold, fontFamily: FONT.display, fontSize: 14, flexShrink: 0 }}>ᚾ</span>
                <span style={{ color: C.textMuted, overflowWrap: 'anywhere', minWidth: 0 }}>{staffEdges.map(e => `${e.node.name.full} (${e.role})`).join(' · ')}</span>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* My Review */}
      {existing?.review && (
        <section className="val-section" style={sectionStyle}>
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
        <section className="val-section" style={sectionStyle}>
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
                {synopsisOpen ? 'SHOW LESS ▲' : 'READ THE FULL TALE ▼'}
              </button>
            )}
          </Panel>
        </section>
      )}

      {/* Overview */}
      <section className="val-section" style={sectionStyle}>
        <SectionDivider title="Overview" rune="ᚱ" />
        <div style={{ display: 'flex', flexDirection: 'column', gap: 30 }}>

          {/* AniList metadata grid */}
          <div style={{ display: 'grid', gridTemplateColumns: `repeat(auto-fill, minmax(${isCompact ? 140 : 168}px, 1fr))`, gap: 10 }}>
            {[
              { label: 'Status',     value: formatStatus(data.status),              rune: 'ᛊ' },
              { label: 'Format',     value: data.format?.replace(/_/g, ' '),        rune: 'ᛏ' },
              { label: 'Start Date', value: anilistDateToString(data.startDate),    rune: 'ᛞ' },
              { label: 'End Date',   value: anilistDateToString(data.endDate),      rune: 'ᛞ' },
              { label: 'Country',    value: data.countryOfOrigin,                   rune: 'ᚱ' },
              { label: 'Readers',    value: data.popularity ? data.popularity.toLocaleString() : null, rune: 'ᚠ' },
            ].filter((r) => r.value).map((row) => (
              <div key={row.label} style={{ padding: '14px 16px', borderRadius: 12, background: 'rgba(26,18,14,0.6)', border: '1px solid rgba(255,255,255,0.07)', minWidth: 0 }}>
                <div style={{ ...tinyLabel, display: 'flex', gap: 6 }}>
                  <span aria-hidden="true" style={{ color: C.gold }}>{row.rune}</span>{row.label}
                </div>
                <div style={{ fontSize: 14, color: C.text, fontWeight: 600, overflowWrap: 'anywhere' }}>{row.value}</div>
              </div>
            ))}
          </div>

          {/* My entry grid */}
          {existing && (() => {
            const myRows = [
              existing.dateStarted   && { label: 'My Start Date', value: formatDate(existing.dateStarted),   rune: 'ᛞ' },
              existing.dateCompleted && { label: 'My End Date',   value: formatDate(existing.dateCompleted), rune: 'ᛞ' },
              existing.rereadCount > 0 && { label: 'Times Read', value: `${existing.rereadCount}×`,         rune: 'ᚲ' },
              existing.platforms?.length > 0 && { label: 'Reading On', value: existing.platforms.map((p) => p.name).join(', '), rune: 'ᛚ' },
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

          {/* Tags */}
          {(tags.length > 0 || spoilerCount > 0) && (
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 12, flexWrap: 'wrap' }}>
                <div style={{ ...tinyLabel, marginBottom: 0 }}>ᚷ Tags</div>
                {spoilerCount > 0 && (
                  <button type="button" onClick={() => setShowSpoilers(s => !s)} aria-pressed={showSpoilers}
                    style={{ fontFamily: FONT.display, fontSize: 9.5, letterSpacing: '0.14em', color: showSpoilers ? C.red : C.textMuted, background: 'transparent', border: `1px solid ${showSpoilers ? C.red + '55' : 'rgba(255,255,255,0.1)'}`, borderRadius: 999, padding: '4px 12px', cursor: 'pointer' }}>
                    {showSpoilers ? 'HIDE' : 'SHOW'} {spoilerCount} SPOILER{spoilerCount > 1 ? 'S' : ''}
                  </button>
                )}
              </div>
              <div style={{ display: 'flex', gap: 7, flexWrap: 'wrap' }}>
                {tags.map((t, i) => (
                  <span key={i} style={{ fontSize: 11.5, color: t.isMediaSpoiler ? C.red : C.textMuted, padding: '4px 11px', borderRadius: 999, border: `1px solid ${t.isMediaSpoiler ? C.red + '44' : 'rgba(255,255,255,0.08)'}`, background: 'rgba(26,18,14,0.6)' }}>{t.name}</span>
                ))}
              </div>
            </div>
          )}

          {/* External links */}
          {readLinks.length > 0 && (
            <div>
              <div style={{ ...tinyLabel, marginBottom: 12 }}>ᛚ Read Online</div>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                {readLinks.map((link, i) => (
                  <a key={i} href={link.url} target="_blank" rel="noopener noreferrer" style={{ fontSize: 11.5, fontWeight: 600, letterSpacing: '0.1em', color: C.primary, padding: '0 16px', minHeight: 36, display: 'inline-flex', alignItems: 'center', gap: 8, borderRadius: 999, border: `1px solid ${C.primary}44`, background: C.primarySoft, fontFamily: FONT.display, textDecoration: 'none', transition: 'all .2s' }}
                    onMouseEnter={(e) => { e.currentTarget.style.borderColor = C.primary; e.currentTarget.style.boxShadow = `0 0 16px ${C.primary}33` }}
                    onMouseLeave={(e) => { e.currentTarget.style.borderColor = C.primary + '44'; e.currentTarget.style.boxShadow = 'none' }}
                  >
                    {link.site}
                    <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M7 17L17 7M9 7h8v8" /></svg>
                  </a>
                ))}
              </div>
            </div>
          )}
        </div>
      </section>

      <ReleaseLedger media={data} isCompact={isCompact} sectionStyle={sectionStyle} />

      {/* Staff */}
      {staffEdges.length > 0 && (
        <section className="val-section" style={sectionStyle}>
          <SectionDivider title="Staff" rune="ᚾ" right={`${staffEdges.length} listed`} />
          <div style={{ display: 'grid', gridTemplateColumns: gridCols, gap: '18px 14px' }}>
            {staffEdges.map((edge, i) => <StaffCard key={i} edge={edge} />)}
          </div>
        </section>
      )}

      {/* Characters */}
      {charEdges.length > 0 && (
        <section className="val-section" style={sectionStyle}>
          <SectionDivider title="Characters" rune="ᛈ" right={`${charEdges.length} listed`} />
          <div style={{ display: 'grid', gridTemplateColumns: gridCols, gap: '18px 14px' }}>
            {(showAllChars ? charEdges : charEdges.slice(0, 12)).map((edge, i) => (
              <CharacterCard key={i} edge={edge} />
            ))}
          </div>
          {charEdges.length > 12 && (
            <button
              type="button"
              onClick={() => setShowAllChars((s) => !s)}
              style={{ marginTop: 24, fontFamily: FONT.display, fontSize: 11, fontWeight: 600, letterSpacing: '0.2em', color: C.primary, background: C.primarySoft, border: `1px solid ${C.primary}44`, borderRadius: 999, padding: '0 26px', minHeight: 42, cursor: 'pointer', transition: 'all .2s' }}
              onMouseEnter={(e) => { e.currentTarget.style.borderColor = C.primary }}
              onMouseLeave={(e) => { e.currentTarget.style.borderColor = C.primary + '44' }}
            >{showAllChars ? '▲ Show Less' : `▼ Show All ${charEdges.length} Characters`}</button>
          )}
        </section>
      )}

      {/* Relations */}
      {relationEdges.length > 0 && (
        <section className="val-section" style={sectionStyle}>
          <SectionDivider title="Related Titles" rune="ᚦ" right={`${relationEdges.length} related`} />
          <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap', justifyContent: isCompact ? 'center' : 'flex-start' }}>
            {relationEdges.map((edge, i) => <RelationCard key={i} edge={edge} onOpen={openRelation} />)}
          </div>
        </section>
      )}

      {/* Add/Edit modal */}
      {showModal && (
        <AddToListModal
          mangaData={data}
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
