// Style values the realm's pieces share, built from its colours
import { FONT } from './fonts'

export function createStyles({ C, Emblem }) {
  const tinyLabel = {
    fontSize: 9.5, letterSpacing: '0.28em', color: C.textMuted, fontFamily: FONT.display,
    fontWeight: 600, textTransform: 'uppercase',
  }
  return {
    tinyLabel,
    statLabel: { ...tinyLabel, marginBottom: 6 },
    shimmerBg: {
      background: `linear-gradient(110deg, ${C.surface} 30%, ${C.surfaceHover} 50%, ${C.surface} 70%)`,
      backgroundSize: '200% 100%', animation: 'shimmer 1.6s infinite',
    },
    // Where a missing cover would be
    placeholder: (size = 30) => (
      <div style={{ width: '100%', height: '100%', display: 'grid', placeItems: 'center', background: `radial-gradient(circle at 50% 40%, ${C.surfaceHover}, ${C.bg})` }}>
        <Emblem size={size} color={C.textDim} strokeWidth={1.2} />
      </div>
    ),
    // A segmented-control option (season switcher, view toggle)
    segStyle: (on, color = C.gold) => ({
      display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 7, boxSizing: 'border-box',
      minHeight: 38, padding: '0 16px', borderRadius: 999, cursor: 'pointer', whiteSpace: 'nowrap', flexShrink: 0,
      fontFamily: FONT.display, fontSize: 10.5, fontWeight: 600, letterSpacing: '0.16em', textTransform: 'uppercase',
      color: on ? color : C.textMuted,
      background: on ? `radial-gradient(120% 140% at 50% 120%, ${color}26, transparent 65%), ${color}1a` : 'transparent',
      border: `1px solid ${on ? color + '66' : 'transparent'}`,
      WebkitTapHighlightColor: 'transparent', touchAction: 'manipulation',
    }),
    segGroup: {
      display: 'inline-flex', gap: 3, padding: 3, borderRadius: 999, maxWidth: '100%', boxSizing: 'border-box',
      background: `linear-gradient(180deg, rgba(${C.rgb.raised},0.7), rgba(${C.rgb.panel},0.55))`,
      border: '1px solid rgba(255,255,255,0.07)', overflowX: 'auto',
    },
  }
}
