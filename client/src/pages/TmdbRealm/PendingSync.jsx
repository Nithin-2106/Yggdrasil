// "Waiting to sync": a list entry changed while offline that hasn't reached
// the server yet. Small and quiet; the app-wide status bar carries the rest.
import { useRealm } from './realmContext'
import { FONT } from './fonts'

export default function PendingSyncMark({ compact = false, style }) {
  const { C } = useRealm()
  return (
    <span
      title="Saved on this device. It will sync when you’re back online."
      style={{
        display: 'inline-flex', alignItems: 'center', gap: 5, flexShrink: 0,
        fontFamily: FONT.display, fontSize: 'max(10.5px, var(--fs-min))', fontWeight: 600, letterSpacing: '0.08em',
        color: C.silver, whiteSpace: 'nowrap',
        ...style,
      }}
    >
      <svg width={compact ? 11 : 12} height={compact ? 11 : 12} viewBox="0 0 24 24" fill="none" stroke="currentColor"
        strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        {/* a cloud with a small clock: saved here, going up later */}
        <path d="M7 18a4.5 4.5 0 0 1-.6-8.96A6 6 0 0 1 18 8.5a4 4 0 0 1 .5 7.97" />
        <circle cx="13" cy="16" r="4" />
        <path d="M13 14.2V16l1.2 1" />
      </svg>
      Waiting to sync
    </span>
  )
}
