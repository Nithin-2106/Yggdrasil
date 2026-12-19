// Inline style helpers shared by Midgard's newer sections
import { C, FONT } from './theme'

// A pill-shaped link/button ("See all", "Show more", tabs)
export const pillStyle = (color = C.gold) => ({
  display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 7, boxSizing: 'border-box',
  minHeight: 36, padding: '0 16px', borderRadius: 999, cursor: 'pointer', whiteSpace: 'nowrap',
  fontFamily: FONT.display, fontSize: 10.5, fontWeight: 700, letterSpacing: '0.16em', textTransform: 'uppercase',
  color, background: 'rgba(9,16,21,0.7)', border: `1px solid ${color}55`, textDecoration: 'none',
  WebkitTapHighlightColor: 'transparent', touchAction: 'manipulation',
})

// A segmented-control option (Rankings tabs, season switcher, view toggle)
export const segStyle = (on, color = C.gold) => ({
  display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 7, boxSizing: 'border-box',
  minHeight: 38, padding: '0 16px', borderRadius: 999, cursor: 'pointer', whiteSpace: 'nowrap', flexShrink: 0,
  fontFamily: FONT.display, fontSize: 10.5, fontWeight: 600, letterSpacing: '0.16em', textTransform: 'uppercase',
  color: on ? color : C.textMuted,
  background: on ? `radial-gradient(120% 140% at 50% 120%, ${color}26, transparent 65%), ${color}1a` : 'transparent',
  border: `1px solid ${on ? color + '66' : 'transparent'}`,
  WebkitTapHighlightColor: 'transparent', touchAction: 'manipulation',
})

export const segGroup = {
  display: 'inline-flex', gap: 3, padding: 3, borderRadius: 999, maxWidth: '100%', boxSizing: 'border-box',
  background: 'linear-gradient(180deg, rgba(21,35,46,0.7), rgba(14,24,32,0.55))',
  border: '1px solid rgba(255,255,255,0.07)', overflowX: 'auto',
}

export const srOnly = {
  position: 'absolute', width: 1, height: 1, padding: 0, margin: -1,
  overflow: 'hidden', clip: 'rect(0 0 0 0)', whiteSpace: 'nowrap', border: 0,
}

export const tinyLabel = {
  fontSize: 9.5, letterSpacing: '0.28em', color: C.textMuted, fontFamily: FONT.display,
  fontWeight: 600, textTransform: 'uppercase',
}

export const shimmerBg = {
  background: `linear-gradient(110deg, ${C.surface} 30%, ${C.surfaceHover} 50%, ${C.surface} 70%)`,
  backgroundSize: '200% 100%', animation: 'shimmer 1.6s infinite',
}
