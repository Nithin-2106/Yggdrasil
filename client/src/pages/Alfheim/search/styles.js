// client/src/pages/Alfheim/search/styles.js
import { C, FONT } from '../theme'

export const shimmerBg = {
  background: `linear-gradient(110deg, ${C.surface} 30%, ${C.surfaceHover} 50%, ${C.surface} 70%)`,
  backgroundSize: '200% 100%', animation: 'shimmer 1.6s infinite',
}

// ── Empty state ───────────────────────────────────────────────────────────────
// query:  the search that ran (not whatever is in the box now)
// format: the active format filter, when the results exist but none match it
export const hintBtn = {
  display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 8,
  fontFamily: FONT.display, fontSize: 11, fontWeight: 600, letterSpacing: '0.2em', textTransform: 'uppercase',
  color: C.gold, background: 'rgba(242,207,126,0.06)', textDecoration: 'none',
  border: `1px solid ${C.borderGold}`, borderRadius: 999,
  padding: '0 22px', minHeight: 44, cursor: 'pointer', boxSizing: 'border-box',
}
