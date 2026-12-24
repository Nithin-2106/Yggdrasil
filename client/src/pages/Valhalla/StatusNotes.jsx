// Small shared notices for the Valhalla pages: a load error with Retry, and
// the "AniList is busy" note shown while the shared rate limiter holds
// requests back.
import { useAniListBusy } from '../../hooks/useAniListBusy'
import { C, FONT } from './theme'
import { RuneStone } from './ornaments'

export function RetryIcon({ size = 14 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M20 12a8 8 0 1 1-2.3-5.6M20 4v5h-5" />
    </svg>
  )
}

function RetryButton({ onClick, small = false }) {
  return (
    <button
      type="button"
      onClick={onClick}
      style={{
        display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 8, flexShrink: 0,
        fontFamily: FONT.display, fontSize: 'max(11px, var(--fs-min))', fontWeight: 600, letterSpacing: 'min(0.2em, var(--ls-max))',
        color: C.primary, background: C.primarySoft,
        border: `1px solid ${C.primary}55`, borderRadius: 999,
        padding: small ? '0 16px' : '0 24px', minHeight: 44, cursor: 'pointer',
        WebkitTapHighlightColor: 'transparent', touchAction: 'manipulation',
      }}
    >
      <RetryIcon size={small ? 13 : 14} />
      RETRY
    </button>
  )
}

/**
 * A failed load. `compact` is the one-line version used inside a rail or
 * under a grid; the full version is a centred block.
 */
export function ErrorNotice({ message, onRetry, compact = false, style }) {
  if (compact) {
    return (
      <div role="alert" style={{
        display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap',
        padding: '12px 16px', borderRadius: 14,
        background: 'linear-gradient(180deg, rgba(38,26,19,0.6), rgba(26,18,14,0.5))',
        border: `1px dashed ${C.red}55`,
        ...style,
      }}>
        <RuneStone rune="ᚾ" color={C.red} size={24} />
        <span style={{ flex: '1 1 160px', minWidth: 0, fontFamily: FONT.story, fontStyle: 'italic', fontSize: 16, color: C.textMuted, overflowWrap: 'anywhere' }}>
          {message}
        </span>
        {onRetry && <RetryButton onClick={onRetry} small />}
      </div>
    )
  }
  return (
    <div role="alert" style={{
      padding: '48px 20px', textAlign: 'center',
      display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 16,
      ...style,
    }}>
      <RuneStone rune="ᚾ" color={C.red} size={44} />
      <div style={{ fontFamily: FONT.story, fontStyle: 'italic', fontSize: 19, color: C.textMuted, maxWidth: 440, overflowWrap: 'anywhere' }}>
        {message}
      </div>
      {onRetry && <RetryButton onClick={onRetry} />}
    </div>
  )
}

/** "AniList is busy, retrying…" while the shared rate limiter is waiting. */
export function AniListBusyNote({ style }) {
  const busy = useAniListBusy()
  if (!busy) return null
  return (
    <div role="status" style={{
      display: 'inline-flex', alignItems: 'center', gap: 8, maxWidth: '100%',
      padding: '5px 14px', borderRadius: 999,
      background: 'rgba(16,11,8,0.7)', border: `1px solid ${C.borderGold}`,
      fontFamily: FONT.story, fontStyle: 'italic', fontSize: 14, color: C.textMuted,
      animation: 'val-rise .35s cubic-bezier(.16,1,.3,1)',
      ...style,
    }}>
      <span aria-hidden="true" style={{ color: C.gold, fontFamily: FONT.display, fontStyle: 'normal', fontSize: 12 }}>ᛁ</span>
      AniList is busy, retrying…
    </div>
  )
}
