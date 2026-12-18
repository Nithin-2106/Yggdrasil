// "Pick one for me": a random Plan to Watch entry, never the same one twice in
// a row, shown in a small card with Open and Pick again. A short shuffle
// plays first unless the user prefers reduced motion.
import { C, FONT, TYPE_COLOR } from './theme'
import { SerpentEmblem } from './ornaments'
import InfoLink from './InfoLink'
import { kindOf } from './entryShared'
import { tmdbPosterProps } from '../../utils/display'

const ORIGIN = { Kdrama: 'Korean', Cdrama: 'Chinese', Jdrama: 'Japanese' }

function DiceIcon({ size = 16 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ flexShrink: 0 }}>
      <rect x="4" y="4" width="16" height="16" rx="3.5" />
      <circle cx="9" cy="9" r="1.1" fill="currentColor" stroke="none" />
      <circle cx="15" cy="15" r="1.1" fill="currentColor" stroke="none" />
      <circle cx="15" cy="9" r="1.1" fill="currentColor" stroke="none" />
      <circle cx="9" cy="15" r="1.1" fill="currentColor" stroke="none" />
    </svg>
  )
}

function CloseIcon({ size = 14 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
      <path d="M6 6l12 12M18 6L6 18" />
    </svg>
  )
}

const pillBtn = {
  display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 8,
  minHeight: 44, padding: '0 18px', borderRadius: 999, boxSizing: 'border-box',
  fontFamily: FONT.display, fontSize: 10.5, fontWeight: 700, letterSpacing: '0.16em', textTransform: 'uppercase',
  cursor: 'pointer', whiteSpace: 'nowrap', textDecoration: 'none',
  WebkitTapHighlightColor: 'transparent', touchAction: 'manipulation',
}

/** The button; renders nothing for fewer than two entries. */
export function PickOneButton({ pool, open, onPick, ref }) {
  if (pool.length < 2) return null
  return (
    <button
      ref={ref}
      type="button"
      onClick={onPick}
      aria-expanded={open}
      style={{
        ...pillBtn, padding: '0 16px',
        color: C.crystal, background: 'rgba(143,227,208,0.08)', border: `1px solid ${C.crystal}55`,
      }}
    >
      <DiceIcon size={15} />
      Pick one for me
    </button>
  )
}

/** The card with the pick. */
export function PickOneCard({ picker, onEdit, onClosed, isCompact }) {
  const close = () => { picker.close(); onClosed?.() }
  const { picked, shown, shuffling } = picker
  if (!picked || !shown) return null
  const tc = TYPE_COLOR[shown.type] || C.primary
  const meta = [ORIGIN[shown.type], shown.year, shown.format].filter(Boolean).join(' · ')

  return (
    <div
      role="region"
      aria-label="Random pick"
      onKeyDown={e => { if (e.key === 'Escape') { e.stopPropagation(); close() } }}
      style={{
        position: 'relative', marginTop: 12, padding: isCompact ? 12 : 14,
        display: 'flex', gap: isCompact ? 12 : 16, alignItems: 'center',
        borderRadius: 16, boxSizing: 'border-box', maxWidth: 560,
        background: `radial-gradient(120% 120% at 0% 0%, ${C.crystal}14, transparent 60%), linear-gradient(180deg, rgba(21,35,46,0.85), rgba(14,24,32,0.75))`,
        border: `1px solid ${C.crystal}44`,
        boxShadow: `0 14px 36px rgba(0,0,0,0.45), 0 0 24px ${C.crystal}14`,
        animation: 'mid-rise .3s cubic-bezier(.16,1,.3,1)',
      }}
    >
      <div style={{
        width: isCompact ? 64 : 72, height: isCompact ? 92 : 104, flexShrink: 0,
        borderRadius: 10, overflow: 'hidden', background: C.surface, border: '1px solid rgba(255,255,255,0.08)',
        opacity: shuffling ? 0.75 : 1, transition: 'opacity .15s',
      }}>
        {shown.coverImage
          ? <img {...tmdbPosterProps(shown.coverImage, isCompact ? '64px' : '72px')} alt="" decoding="async" style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
          : (
            <div style={{ width: '100%', height: '100%', display: 'grid', placeItems: 'center' }}>
              <SerpentEmblem size={22} color={C.textDim} strokeWidth={1.2} />
            </div>
          )}
      </div>

      <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 6 }}>
        <span style={{ fontFamily: FONT.display, fontSize: 9.5, fontWeight: 700, letterSpacing: '0.22em', color: C.crystal, textTransform: 'uppercase' }}>
          {shuffling ? 'Casting the runes…' : 'Tonight’s voyage'}
        </span>
        <span aria-live="polite" style={{
          fontSize: isCompact ? 15 : 16, fontWeight: 600, color: C.text, lineHeight: 1.3,
          display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden', overflowWrap: 'anywhere',
        }}>
          {shuffling ? <span aria-hidden="true">{shown.title}</span> : picked.title}
        </span>
        {meta && <span style={{ fontSize: 11, color: tc, fontFamily: FONT.display, letterSpacing: '0.06em', opacity: 0.85 }}>{meta}</span>}
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 4 }}>
          {picked.tmdbId ? (
            <InfoLink
              id={picked.tmdbId}
              kind={kindOf(picked)}
              aria-label={`Open ${picked.title}`}
              style={{ ...pillBtn, display: 'inline-flex', color: C.bg, background: `linear-gradient(135deg, ${C.gold}, #D39A55)`, border: 'none', pointerEvents: shuffling ? 'none' : undefined }}
            >Open</InfoLink>
          ) : (
            <button type="button" onClick={() => { if (!shuffling) onEdit(picked) }} aria-disabled={shuffling}
              style={{ ...pillBtn, color: C.bg, background: `linear-gradient(135deg, ${C.gold}, #D39A55)`, border: 'none' }}
            >Edit</button>
          )}
          <button type="button" onClick={() => { if (!shuffling) picker.pickNext() }} aria-disabled={shuffling}
            style={{ ...pillBtn, color: C.crystal, background: 'rgba(143,227,208,0.08)', border: `1px solid ${C.crystal}55`, opacity: shuffling ? 0.6 : 1 }}
          >
            <DiceIcon size={14} />Pick again
          </button>
        </div>
      </div>

      <button
        type="button"
        onClick={close}
        aria-label="Close pick"
        style={{
          alignSelf: 'flex-start', width: 44, height: 44, flexShrink: 0, margin: isCompact ? '-6px -6px 0 0' : '-4px -4px 0 0',
          display: 'grid', placeItems: 'center', padding: 0, borderRadius: '50%',
          background: 'none', border: 'none', color: C.textMuted, cursor: 'pointer',
        }}
      ><CloseIcon /></button>
    </div>
  )
}
