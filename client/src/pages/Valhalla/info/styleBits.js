// client/src/pages/Valhalla/info/styleBits.js
// Style values shared by the Info page's parts
// (kept apart from the components for fast refresh).
import { C, FONT } from '../theme'

export const tinyLabel = { fontSize: 'max(9.5px, var(--fs-min))', letterSpacing: 'min(0.28em, var(--ls-max))', color: C.textMuted, fontFamily: FONT.display, fontWeight: 600, textTransform: 'uppercase', marginBottom: 6 }

export const shimmerBg = {
  background: `linear-gradient(110deg, ${C.surface} 30%, ${C.surfaceHover} 50%, ${C.surface} 70%)`,
  backgroundSize: '200% 100%', animation: 'shimmer 1.6s infinite',
}
