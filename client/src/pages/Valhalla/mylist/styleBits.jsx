// client/src/pages/Valhalla/mylist/styleBits.jsx
// Style values and the cover placeholder shared by My List's rows, cards
// and table (kept apart from the components for fast refresh).
import { C } from '../theme'
import { ShieldEmblem } from '../ornaments'
import { themeVars } from '../../../components/featureTheme'
import { myScoreColor } from '../uiShared'

// The shared feature styles (tag lines) read the realm palette from these
export const FEATURE_VARS = themeVars(C)

// The one shared /10 scale (same colours in every realm)
export const scoreColor = myScoreColor

export const glass = {
  position: 'relative', borderRadius: 16,
  background: 'linear-gradient(180deg, rgba(38,26,19,0.72), rgba(26,18,14,0.6))',
  border: '1px solid rgba(255,255,255,0.07)',
  boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.05), 0 18px 50px rgba(0,0,0,0.35)',
}

export const placeholder = (size = 18) => (
  <div style={{
    width: '100%', height: '100%', display: 'grid', placeItems: 'center',
    background: `radial-gradient(circle at 50% 40%, ${C.surfaceHover}, ${C.bg})`,
  }}>
    <ShieldEmblem size={size} color={C.textDim} strokeWidth={1.2} />
  </div>
)
