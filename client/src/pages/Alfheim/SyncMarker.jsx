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

export function SyncMarker({ entry, compact = false }) {
  if (!entry?.pendingSync) return null
  return (
    <span
      title="Saved on this device. It will sync when you're back online."
      style={{
        display: 'inline-flex', alignItems: 'center', gap: 4, flexShrink: 0,
        fontFamily: FONT.display, fontSize: 'max(9.5px, var(--fs-min))', fontWeight: 600,
        letterSpacing: '0.1em', textTransform: 'uppercase', whiteSpace: 'nowrap',
        color: C.crystal, opacity: 0.9,
      }}
    >
      <ClockIcon size={compact ? 10 : 11} />
      Waiting to sync
    </span>
  )
}
