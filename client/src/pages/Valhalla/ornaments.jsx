// Mythic ornaments shared by Valhalla's pages: the shield-and-spears emblem,
// a small Yggdrasil glyph, axe-beard corner brackets, rune-stone badges and
// an interlaced knot rule. All drawn as SVG; no emoji, no hate-adopted symbols.
import { C, FONT } from './theme'

// Valhalla's emblem: a round shield over crossed spears ("its rafters are
// spear-shafts, its roof is thatched with shields").
export function ShieldEmblem({ size = 18, color = C.gold, strokeWidth = 1.6, style }) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true" style={{ flexShrink: 0, ...style }}
      fill="none" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round">
      <path d="M8 40 40 8M8 8l32 32" />
      <path d="M40 8l-1-6 6 1zM8 8 9 2 3 3z" />
      <circle cx="24" cy="24" r="12.5" />
      <circle cx="24" cy="24" r="3.6" />
      <path d="M24 11.5v9M24 27.5v9M11.5 24h9M27.5 24h9" />
    </svg>
  )
}

export function TreeGlyph({ size = 16, color = 'currentColor', style }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" style={{ flexShrink: 0, ...style }}
      fill="none" stroke={color} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 22V10M12 14l-4-3M12 12l4-3M12 17l-3 3M12 17l3 3" />
      <path d="M12 3c-4 0-7 2.4-7 5.4 0 1.6 1 2.9 2.6 3.6M12 3c4 0 7 2.4 7 5.4 0 1.6-1 2.9-2.6 3.6" />
    </svg>
  )
}

// Axe-beard brackets with a rivet in each corner (same placement as
// Alfheim's leaf filigree, forged instead of grown).
export function Filigree({ color = C.gold, size = 14, opacity = 0.7, inset = 6 }) {
  const base = { position: 'absolute', width: size, height: size, opacity, pointerEvents: 'none', zIndex: 3 }
  const corners = [
    { top: inset, left: inset, rot: 0 },
    { top: inset, right: inset, rot: 90 },
    { bottom: inset, right: inset, rot: 180 },
    { bottom: inset, left: inset, rot: 270 },
  ]
  return corners.map(({ rot, ...pos }, i) => (
    <svg key={i} viewBox="0 0 24 24" aria-hidden="true" style={{ ...base, ...pos, transform: `rotate(${rot}deg)` }}
      fill="none" stroke={color} strokeWidth="1.4" strokeLinejoin="miter">
      <path d="M2 22V8l6-6h14" />
      <path d="M6 22V10l4-4h12" opacity=".6" />
      <rect x="9.6" y="9.6" width="2.8" height="2.8" transform="rotate(45 11 11)" fill={color} stroke="none" />
    </svg>
  ))
}

// A rune carved into a small diamond stone.
export function RuneStone({ rune, color = C.gold, size = 26 }) {
  return (
    <span aria-hidden="true" style={{
      position: 'relative', width: size, height: size, flexShrink: 0,
      display: 'inline-grid', placeItems: 'center',
    }}>
      <span style={{
        position: 'absolute', inset: 3, transform: 'rotate(45deg)',
        border: `1px solid ${color}88`, background: `linear-gradient(135deg, ${color}22, transparent 70%)`,
        boxShadow: `0 0 14px ${color}22`,
      }} />
      <span style={{ position: 'relative', fontFamily: FONT.display, fontSize: size * 0.46, color, lineHeight: 1 }}>{rune}</span>
    </span>
  )
}

const knotSvg = color => `url("data:image/svg+xml;utf8,${encodeURIComponent(
  `<svg xmlns='http://www.w3.org/2000/svg' width='24' height='10' viewBox='0 0 24 10'><path d='M0 5c6 0 6-4 12-4s6 4 12 4' fill='none' stroke='${color}' stroke-width='1'/><path d='M0 5c6 0 6 4 12 4s6-4 12-4' fill='none' stroke='${color}' stroke-width='1'/></svg>`,
)}")`

// Interlaced two-strand rule that fades out to the right.
export function KnotRule({ color = C.gold, style }) {
  return (
    <div aria-hidden="true" style={{
      height: 10, opacity: 0.55,
      background: `${knotSvg(color)} left center / 24px 10px repeat-x`,
      WebkitMaskImage: 'linear-gradient(90deg, #000, #000 35%, transparent)',
      maskImage: 'linear-gradient(90deg, #000, #000 35%, transparent)',
      ...style,
    }} />
  )
}
