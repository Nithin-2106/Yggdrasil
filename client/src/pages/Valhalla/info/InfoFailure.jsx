// client/src/pages/Valhalla/info/InfoFailure.jsx
// Shown when AniList couldn't load the title (or the id is invalid). An
// entry already in the list can still be edited from here.
import { C, FONT } from '../theme'
import { ShieldEmblem } from '../ornaments'
import { RetryIcon } from '../StatusNotes'

export default function InfoFailure({ numericId, existing, onBack, onRetry, onEdit, children }) {
  const failBtn = { fontFamily: FONT.display, fontSize: 11, letterSpacing: '0.22em', borderRadius: 999, padding: '0 22px', minHeight: 44, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 8 }
  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 16, padding: '64px 0', textAlign: 'center' }}>
      <ShieldEmblem size={44} color={C.textDim} strokeWidth={1} />
      <div style={{ color: C.textMuted, fontFamily: FONT.story, fontStyle: 'italic', fontSize: 19 }}>No skald remembers this saga. Failed to load title data.</div>
      {existing && (
        <div style={{ fontSize: 13, color: C.textDim, overflowWrap: 'anywhere', maxWidth: 420 }}>
          It is still in your list as <span style={{ color: C.text }}>{existing.title}</span>.
        </div>
      )}
      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', justifyContent: 'center' }}>
          {numericId && (
            <button type="button" onClick={onRetry} style={{ ...failBtn, color: C.primary, background: C.primarySoft, border: `1px solid ${C.primary}55` }}>
              <RetryIcon size={14} />
              RETRY
            </button>
          )}
          {onBack && (
            <button type="button" onClick={onBack} style={{ ...failBtn, color: C.gold, background: C.goldSoft, border: `1px solid ${C.borderGold}` }}>← BACK</button>
          )}
          {existing && (
            <button type="button" onClick={onEdit} style={{ ...failBtn, color: C.primary, background: C.primarySoft, border: `1px solid ${C.primary}55` }}>
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16v4z" /><path d="M13.5 6.5l4 4" /></svg>
              EDIT MY ENTRY
            </button>
          )}
        </div>
      {children}
    </div>
  )
}
