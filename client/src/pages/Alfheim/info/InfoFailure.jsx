// client/src/pages/Alfheim/info/InfoFailure.jsx
// AniList didn't answer (or the id is no title): the way back, Retry, and
// the user's own entry if it's still on their list
import { C, FONT } from '../theme'
import { ElvenStar } from '../ornaments'
import { RetryButton } from '../feedback'

export default function InfoFailure({ validId, existing, onBack, onRetry, onEdit, children }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 16, padding: '64px 0', textAlign: 'center' }}>
      <ElvenStar size={44} color={C.textDim} strokeWidth={1} />
      <div style={{ color: C.textMuted, fontFamily: FONT.story, fontStyle: 'italic', fontSize: 19 }}>
        {validId ? 'The mists hide this tale. Failed to load anime data.' : 'No such tale — this link doesn’t point to an anime.'}
      </div>
      {existing && (
        <div style={{ color: C.textDim, fontSize: 13, fontFamily: FONT.display, letterSpacing: '0.06em' }}>
          It is still on your list as <span style={{ color: C.text }}>{existing.title}</span>
        </div>
      )}
      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', justifyContent: 'center' }}>
        <button type="button" onClick={onBack} style={{ fontFamily: FONT.display, fontSize: 11, letterSpacing: '0.22em', color: C.gold, background: C.goldSoft, border: `1px solid ${C.borderGold}`, borderRadius: 999, padding: '0 22px', minHeight: 44, cursor: 'pointer' }}>← BACK</button>
        {validId && <RetryButton onClick={onRetry} />}
        {existing && (
          <button type="button" onClick={onEdit} style={{ fontFamily: FONT.display, fontSize: 11, letterSpacing: '0.22em', color: C.primary, background: C.primarySoft, border: `1px solid ${C.primary}55`, borderRadius: 999, padding: '0 22px', minHeight: 44, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 8 }}>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16v4z" /><path d="M13.5 6.5l4 4" /></svg>
            EDIT MY ENTRY
          </button>
        )}
      </div>
      {children}
    </div>
  )
}
