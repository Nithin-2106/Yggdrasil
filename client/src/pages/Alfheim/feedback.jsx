// Shared load-failure and "AniList is busy" notices for Alfheim's pages, so a
// failed request never looks like an empty result and a long rate-limit wait
// never looks like a frozen page.
import { useAniListBusy } from '../../hooks/useAniListBusy'
import { C, FONT } from './theme'
import { RuneStone, ElvenStar } from './ornaments'

export function RetryIcon({ size = 14 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M20 12a8 8 0 1 1-2.3-5.6M20 4v5h-5" />
    </svg>
  )
}

export function RetryButton({ onClick, label = 'Retry', small = false }) {
  return (
    <button
      type="button"
      onClick={onClick}
      style={{
        display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 8, flexShrink: 0,
        fontFamily: FONT.display, fontSize: small ? 10 : 11, fontWeight: 600, letterSpacing: '0.2em', textTransform: 'uppercase',
        color: C.primary, background: C.primarySoft,
        border: `1px solid ${C.primary}55`, borderRadius: 999,
        padding: small ? '0 16px' : '0 24px', minHeight: 44, cursor: 'pointer',
        WebkitTapHighlightColor: 'transparent', touchAction: 'manipulation',
      }}
    >
      <RetryIcon size={small ? 13 : 14} />
      {label}
    </button>
  )
}

// Full-size failure block: a red rune, a line of text and a Retry button.
export function ErrorNotice({ message = 'The mists hide this realm. Could not load.', detail, onRetry, compact = false, style }) {
  return (
    <div role="alert" style={{
      position: 'relative', gridColumn: '1 / -1',
      padding: compact ? '40px 18px' : '56px 24px', textAlign: 'center',
      display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 14,
      borderRadius: 16,
      background: `radial-gradient(90% 80% at 50% 0%, ${C.red}0d, transparent 65%), linear-gradient(180deg, rgba(21,32,57,0.55), rgba(14,21,38,0.45))`,
      border: `1px solid ${C.red}33`,
      ...style,
    }}>
      <RuneStone rune="ᚾ" color={C.red} size={compact ? 36 : 44} />
      <div style={{ fontFamily: FONT.story, fontStyle: 'italic', fontSize: compact ? 18 : 20, color: C.textMuted, lineHeight: 1.4, maxWidth: 460, overflowWrap: 'anywhere' }}>
        {message}
      </div>
      {detail && (
        <div style={{ fontSize: 10, letterSpacing: '0.2em', color: C.textDim, fontFamily: FONT.display, textTransform: 'uppercase' }}>{detail}</div>
      )}
      {onRetry && <RetryButton onClick={onRetry} />}
    </div>
  )
}

// One-line failure strip, for a rail or a section that should keep its place.
export function InlineError({ message = 'Couldn’t load this.', onRetry, style }) {
  return (
    <div role="alert" style={{
      display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap',
      padding: '10px 12px 10px 16px', borderRadius: 14,
      background: 'linear-gradient(90deg, rgba(255,138,154,0.07), rgba(14,21,38,0.45) 60%)',
      border: `1px solid ${C.red}33`,
      minWidth: 0,
      ...style,
    }}>
      <span aria-hidden="true" style={{ fontFamily: FONT.display, color: C.red, fontSize: 15 }}>ᚾ</span>
      <span style={{ flex: '1 1 160px', minWidth: 0, fontFamily: FONT.story, fontStyle: 'italic', fontSize: 16, color: C.textMuted, overflowWrap: 'anywhere' }}>
        {message}
      </span>
      {onRetry && <RetryButton onClick={onRetry} small />}
    </div>
  )
}

// "AniList is busy, retrying…" while AniList's rate limit holds requests
// back. Renders nothing unless `active` (the page is waiting on AniList) and
// the limit is actually in force.
export function BusyNote({ active = true, style }) {
  const busy = useAniListBusy()
  if (!active || !busy) return null
  return (
    <div role="status" style={{
      display: 'inline-flex', alignItems: 'center', gap: 9, maxWidth: '100%', boxSizing: 'border-box',
      padding: '6px 14px 6px 10px', borderRadius: 999,
      background: 'rgba(10,17,32,0.78)', border: `1px solid ${C.borderGold}`,
      fontFamily: FONT.story, fontStyle: 'italic', fontSize: 15, color: C.textMuted, lineHeight: 1.3,
      animation: 'fadeIn .3s ease',
      ...style,
    }}>
      <span className="alf-busy-spin" style={{ display: 'inline-flex', flexShrink: 0 }}>
        <ElvenStar size={14} color={C.gold} strokeWidth={1.8} />
      </span>
      AniList is busy, retrying…
    </div>
  )
}
