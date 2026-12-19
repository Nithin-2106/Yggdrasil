// client/src/pages/Valhalla/browse/styleBits.jsx
// Style values and the cover placeholder shared by Browse's parts (kept
// apart from the components for fast refresh).
import { C, FONT } from '../theme'
import { ShieldEmblem } from '../ornaments'

export const EASE = 'cubic-bezier(.16,1,.3,1)'

export const placeholder = (size = 30) => (
  <div style={{
    width: '100%', height: '100%', display: 'grid', placeItems: 'center',
    background: `radial-gradient(circle at 50% 40%, ${C.surfaceHover}, ${C.bg})`,
  }}>
    <ShieldEmblem size={size} color={C.textDim} strokeWidth={1.2} />
  </div>
)

export const shimmerBg = {
  background: `linear-gradient(110deg, ${C.surface} 30%, ${C.surfaceHover} 50%, ${C.surface} 70%)`,
  backgroundSize: '200% 100%', animation: 'shimmer 1.6s infinite',
}

export const tinyLabel = {
  fontSize: 9.5, letterSpacing: '0.28em', color: C.textMuted, fontFamily: FONT.display,
  fontWeight: 600, textTransform: 'uppercase', flexShrink: 0,
}

export const selectStyle = {
  minHeight: 44, padding: '0 34px 0 14px', borderRadius: 12, boxSizing: 'border-box', width: '100%',
  fontFamily: FONT.display, fontSize: 13, letterSpacing: '0.06em', color: C.text,
  background: `${C.input} url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 24 24' fill='none' stroke='%23F5CF78' stroke-width='2.2' stroke-linecap='round'%3E%3Cpath d='M6 9l6 6 6-6'/%3E%3C/svg%3E") no-repeat right 12px center`,
  border: `1px solid ${C.borderGold}`, appearance: 'none', WebkitAppearance: 'none', cursor: 'pointer',
}
