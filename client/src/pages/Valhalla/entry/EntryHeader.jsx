// client/src/pages/Valhalla/entry/EntryHeader.jsx
import { C, FONT } from '../theme'
import { RuneStone } from '../ornaments'

export default function EntryHeader({ entry, headingId, onClose, signedOut, onSignIn, note, isCompact }) {
  return (
    <>
      {/* Header */}
      <div style={{ padding: isCompact ? '16px 18px 14px' : '20px 28px 16px', borderBottom: `1px solid ${C.borderGold}`, display: 'flex', alignItems: 'center', justifyContent: 'space-between', position: 'sticky', top: 0, background: C.surfaceHover, zIndex: 10, borderRadius: '20px 20px 0 0' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <RuneStone rune="ᚨ" color={C.gold} size={28} />
          <span id={headingId} style={{ fontFamily: FONT.display, fontSize: 13, letterSpacing: '0.28em', color: C.gold, textTransform: 'uppercase', fontWeight: 700 }}>
            {entry ? 'Edit Entry' : 'Add to My List'}
          </span>
        </div>
        <button
          type="button" onClick={onClose} aria-label="Close"
          style={{ width: 44, height: 44, borderRadius: '50%', background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.08)', color: C.textMuted, fontSize: 20, cursor: 'pointer', lineHeight: 1 }}
        >×</button>
      </div>

      {signedOut && (
        <div role="alert" style={{ margin: isCompact ? '14px 18px 0' : '18px 28px 0', padding: '10px 12px 10px 16px', borderRadius: 12, background: `${C.red}14`, border: `1px solid ${C.red}55`, display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
          <span style={{ flex: '1 1 200px', minWidth: 0, color: C.text, fontFamily: FONT.story, fontStyle: 'italic', fontSize: 16 }}>
            You were signed out — sign in again to save.
          </span>
          <button
            type="button" onClick={onSignIn}
            style={{ fontFamily: FONT.display, fontSize: 11, fontWeight: 600, letterSpacing: '0.18em', color: C.bg, background: `linear-gradient(135deg, ${C.gold}, #E2A954)`, border: 'none', borderRadius: 999, padding: '0 18px', minHeight: 44, cursor: 'pointer', flexShrink: 0 }}
          >SIGN IN</button>
        </div>
      )}

      {note && (
        <div role="status" style={{ margin: isCompact ? '14px 18px 0' : '18px 28px 0', padding: '10px 16px', borderRadius: 12, background: C.goldSoft, border: `1px solid ${C.borderGold}`, color: C.text, fontFamily: FONT.story, fontStyle: 'italic', fontSize: 16 }}>
          {note}
        </div>
      )}
    </>
  )
}
