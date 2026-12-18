// Small "Waiting to sync" mark for entries changed while offline (they
// carry `pendingSync` until the outbox is sent and the list reloads), and
// the "Offline copy" note shown beside My List's count.
import { C, FONT } from './theme'

function ClockIcon({ size = 11 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ flexShrink: 0 }}>
      <circle cx="12" cy="12" r="8.5" /><path d="M12 7.5V12l3 2" />
    </svg>
  )
}

function CloudOffIcon({ size = 12 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ flexShrink: 0 }}>
      <path d="M7 18h10.5a3.5 3.5 0 0 0 .6-6.95A5.5 5.5 0 0 0 7.6 9.1 4.5 4.5 0 0 0 7 18z" /><path d="M4 4l16 16" />
    </svg>
  )
}

export function SyncMarker({ entry, compact = false, style }) {
  if (!entry?.pendingSync) return null
  return (
    <span
      title="Saved on this device. It will sync when you're back online."
      style={{
        display: 'inline-flex', alignItems: 'center', gap: 4, flexShrink: 0,
        fontFamily: FONT.display, fontSize: compact ? 9 : 9.5, fontWeight: 600,
        letterSpacing: '0.1em', textTransform: 'uppercase', whiteSpace: 'nowrap',
        color: C.crystal, opacity: 0.9,
        ...style,
      }}
    >
      <ClockIcon size={compact ? 10 : 11} />
      Waiting to sync
    </span>
  )
}

export function OfflineNote({ style }) {
  return (
    <span
      role="status"
      title="No connection: this is the copy kept on this device"
      style={{
        display: 'inline-flex', alignItems: 'center', gap: 6,
        fontFamily: FONT.story, fontStyle: 'italic', fontSize: 14, letterSpacing: 0,
        textTransform: 'none', color: C.textMuted, whiteSpace: 'nowrap',
        ...style,
      }}
    >
      <span style={{ display: 'inline-flex', color: C.crystal }}><CloudOffIcon /></span>
      Offline copy — changes will sync
    </span>
  )
}
