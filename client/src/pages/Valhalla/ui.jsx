// Small shared pieces for Valhalla's pages: relative dates and the offline mark.
import { C, FONT } from './theme'
import { relativeTime, fullDate } from '../../utils/display'

// ── Dates ────────────────────────────────────────────────────────────────────
/** "Added 3 days ago", with the full date as a tooltip and for screen readers. */
export function RelTime({ date, prefix = '', style }) {
  const rel = relativeTime(date)
  if (!rel) return null
  const full = fullDate(date)
  return (
    <time dateTime={new Date(date).toISOString()} title={full} style={style}>
      {prefix}{rel}
      {full && <span className="val-sr"> ({full})</span>}
    </time>
  )
}

// ── Offline ──────────────────────────────────────────────────────────────────
function CloudWaitIcon({ size = 12 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ flexShrink: 0 }}>
      <path d="M7 18h10.5a4 4 0 0 0 .6-7.95A6 6 0 0 0 6.4 9.1 4.5 4.5 0 0 0 7 18z" />
      <path d="M12 11v3l2 1.2" />
    </svg>
  )
}

/** "Waiting to sync" on an entry changed offline that the server hasn't seen yet. */
export function PendingSyncMark({ entry, small = false, style }) {
  if (!entry?.pendingSync) return null
  return (
    <span
      title="Saved on this device. It will sync when you’re back online."
      style={{
        display: 'inline-flex', alignItems: 'center', gap: 5, flexShrink: 0, whiteSpace: 'nowrap',
        fontFamily: FONT.story, fontStyle: 'italic', fontSize: small ? 12 : 13, lineHeight: 1.2,
        color: C.aurora, opacity: 0.9,
        ...style,
      }}
    >
      <CloudWaitIcon size={small ? 11 : 12} />
      Waiting to sync
    </span>
  )
}
