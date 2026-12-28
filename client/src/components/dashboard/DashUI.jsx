// The building blocks of the Top 10: poster badges, the section header and
// the horizontal rail.
// Colours and ornaments come from the realm's theme (see dashTheme.js).
import Rail from '../Rail'
import { useDashTheme } from './dashTheme'

// Stand-in for a poster without art: the realm's emblem on a soft glow
export function Placeholder({ size = 30 }) {
  const { C, Emblem } = useDashTheme()
  return (
    <div style={{
      width: '100%', height: '100%', display: 'grid', placeItems: 'center',
      background: `radial-gradient(circle at 50% 40%, ${C.surfaceHover}, ${C.bg})`,
    }}>
      <Emblem size={size} color={C.textDim} strokeWidth={1.2} />
    </div>
  )
}

// Small dark-glass badge that sits on posters.
export function PosterBadge({ color, children, style }) {
  const { C, FONT } = useDashTheme()
  return (
    <div style={{
      position: 'absolute', padding: '3px 8px', borderRadius: 999,
      background: C.veil, border: `1px solid ${color}66`,
      fontSize: 'max(9px, var(--fs-badge))', letterSpacing: 'min(0.14em, var(--ls-max))', color, fontFamily: FONT.display, fontWeight: 600,
      lineHeight: 1.3, whiteSpace: 'nowrap',
      ...style,
    }}>{children}</div>
  )
}

// Title + optional right-side content, which wraps when it must.
export function SectionHeader({ title, rune, right, isCompact }) {
  const { C, FONT, RuneStone, KnotRule } = useDashTheme()
  return (
    <div style={{ marginBottom: isCompact ? 8 : 20 }}>
      <div style={{
        display: 'flex', alignItems: 'center',
        justifyContent: right ? 'space-between' : 'flex-start',
        flexWrap: 'wrap', gap: isCompact ? 10 : 14, minHeight: isCompact ? 44 : undefined,
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: isCompact ? 10 : 14, minWidth: 0 }}>
          <RuneStone rune={rune} color={C.gold} size={isCompact ? 26 : 30} />
          <h2 style={{
            fontFamily: FONT.display, fontSize: 15, fontWeight: 700, lineHeight: isCompact ? 1.25 : undefined,
            letterSpacing: 'min(0.26em, var(--ls-max))', color: C.text, margin: 0,
            textTransform: 'uppercase',
            whiteSpace: isCompact ? 'normal' : 'nowrap', minWidth: 0,
          }}>{title}</h2>
        </div>
        {right}
      </div>
      <KnotRule color={C.gold} style={{ marginTop: isCompact ? 6 : 12 }} />
    </div>
  )
}

// Six-dot grip: "this can be dragged"
export function GripIcon({ size = 16 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <circle cx="9" cy="6" r="1.7" /><circle cx="15" cy="6" r="1.7" />
      <circle cx="9" cy="12" r="1.7" /><circle cx="15" cy="12" r="1.7" />
      <circle cx="9" cy="18" r="1.7" /><circle cx="15" cy="18" r="1.7" />
    </svg>
  )
}

// ── The rail ──────────────────────────────────────────────────────────────────
// `memoryKey` names it, so Back from an Info page finds it where it was left
// (in realms whose theme sets `railMemory`).
export function HorizontalScroll({ children, label, memoryKey, isCompact, gap = isCompact ? '10px' : '16px', paddingTop = '14px', paddingBottom = '14px' }) {
  const { C, glass, railMemory } = useDashTheme()
  return (
    <Rail bleed label={label} colors={{ C, glass }} storeKey={railMemory && memoryKey ? `${railMemory}${memoryKey}` : null} style={{ gap, paddingTop, paddingBottom }}>
      {children}
    </Rail>
  )
}
