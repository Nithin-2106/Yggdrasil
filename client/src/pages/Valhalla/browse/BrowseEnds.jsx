// client/src/pages/Valhalla/browse/BrowseEnds.jsx
import { C, FONT } from '../theme'
import { ShieldEmblem, Filigree } from '../ornaments'
import { tinyLabel } from './styleBits'

export function NothingFound({ hasFilters, onClear, isCompact }) {
  return (
    <div style={{
      position: 'relative', borderRadius: 16,
      padding: isCompact ? '48px 20px' : '64px 24px', textAlign: 'center',
      background: 'linear-gradient(180deg, rgba(38,26,19,0.5), rgba(26,18,14,0.4))',
      border: `1px dashed ${C.borderGold}`,
      display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 14,
    }}>
      <Filigree color={C.gold} size={12} opacity={0.45} />
      <ShieldEmblem size={44} color={C.gold} strokeWidth={1} style={{ opacity: 0.55 }} />
      <div style={{ fontFamily: FONT.story, fontStyle: 'italic', fontSize: isCompact ? 18 : 20, color: C.textMuted, lineHeight: 1.4 }}>
        No sagas are sung beneath these rafters.
      </div>
      <div style={{ ...tinyLabel, color: C.textDim, letterSpacing: '0.22em' }}>
        No titles found for this combination
      </div>
      {hasFilters && (
        <button type="button" onClick={onClear} style={{
          minHeight: 44, padding: '0 22px', borderRadius: 999, cursor: 'pointer',
          fontFamily: FONT.display, fontSize: 11, fontWeight: 600, letterSpacing: '0.18em', textTransform: 'uppercase',
          color: C.gold, background: C.goldSoft, border: `1px solid ${C.gold}55`,
        }}>Clear filters</button>
      )}
    </div>
  )
}

export function SagaEnd() {
  return (
    <div style={{
      display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10,
      padding: '28px 0 64px', textAlign: 'center',
    }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 14, width: '100%', maxWidth: 360 }}>
        <span aria-hidden="true" style={{ flex: 1, height: 1, background: `linear-gradient(90deg, transparent, ${C.gold}66)` }} />
        <ShieldEmblem size={22} color={C.gold} strokeWidth={1.3} style={{ opacity: 0.8 }} />
        <span aria-hidden="true" style={{ flex: 1, height: 1, background: `linear-gradient(270deg, transparent, ${C.gold}66)` }} />
      </div>
      <div style={{ fontFamily: FONT.story, fontStyle: 'italic', fontSize: 17, color: C.textMuted }}>
        Here ends the saga.
      </div>
    </div>
  )
}
