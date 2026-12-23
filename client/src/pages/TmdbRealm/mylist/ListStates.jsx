// What My List shows instead of entries: loading, a failed load with Retry,
// and the "offline copy" note in the toolbar.
import { RuneStone } from '../ornaments'
import { RewatchIcon } from './icons'
import { useRealm } from '../realmContext'
import { FONT } from '../fonts'

export function ListLoading() {
  const { C, Emblem } = useRealm()
  return (
    <div role="status" style={{ padding: '64px 16px', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 14 }}>
      <span className="mid-ml-spin" style={{ display: 'inline-flex' }}>
        <Emblem size={38} color={C.gold} strokeWidth={1.1} style={{ opacity: 0.6 }} />
      </span>
      <span style={{ fontFamily: FONT.story, fontStyle: 'italic', fontSize: 19, color: C.textMuted }}>
        Loading the realm…
      </span>
    </div>
  )
}

export function ListError({ onRetry, isCompact }) {
  const { C } = useRealm()
  return (
    <div role="alert" style={{ padding: isCompact ? '48px 16px' : '64px 24px', textAlign: 'center', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 16 }}>
      <RuneStone rune="ᚾ" color={C.red} size={44} />
      <div style={{ fontFamily: FONT.story, fontStyle: 'italic', fontSize: 20, color: C.textMuted }}>
        Couldn't load your list
      </div>
      <button
        type="button"
        onClick={onRetry}
        style={{
          display: 'inline-flex', alignItems: 'center', gap: 8,
          fontFamily: FONT.display, fontSize: 11, fontWeight: 600, letterSpacing: '0.2em',
          color: C.primary, background: C.primarySoft,
          border: `1px solid ${C.primary}55`, borderRadius: 999,
          padding: '0 24px', minHeight: 44, cursor: 'pointer',
        }}
      >
        <RewatchIcon size={14} />
        RETRY
      </button>
    </div>
  )
}

// The list came from this device's copy while offline
export function OfflineNote() {
  const { C } = useRealm()
  return (
    <span
      title="You’re seeing the copy kept on this device. Changes you make are saved here and sync when you’re back online."
      style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontFamily: FONT.story, fontStyle: 'italic', fontSize: 14, color: C.textMuted }}
    >
      <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke={C.silver} strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M7 18a4.5 4.5 0 0 1-.6-8.96A6 6 0 0 1 18 8.5a4 4 0 0 1 .5 7.97H7z" /><path d="M4 4l16 16" />
      </svg>
      Offline copy — changes will sync
    </span>
  )
}
