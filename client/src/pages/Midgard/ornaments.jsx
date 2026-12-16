// Mythic ornaments shared by Midgard's pages: the world-serpent emblem, a
// small Yggdrasil glyph, wave-curl corners, rune-stone badges and an
// interlaced knot rule. All drawn as SVG; no emoji, no hate-adopted symbols.
import { C, FONT } from './theme'

// Midgard's emblem: Jörmungandr coiled around the world, biting its tail.
export function SerpentEmblem({ size = 18, color = C.gold, strokeWidth = 1.6, style }) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true" style={{ flexShrink: 0, ...style }}
      fill="none" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round">
      <path d="M37 13.5A16 16 0 1 0 39.5 28" />
      <path d="M39.5 28c2.6-.6 4.6-2.6 4.6-5.2s-2.4-4.2-5-3.6c-1.6.4-2.4 1.8-2.2 3.4" />
      <circle cx="41" cy="22.6" r=".9" fill={color} />
      <path d="M37 13.5l-2.6-3.8M37 13.5l1.6-4.2" />
      <circle cx="24" cy="24" r="7" />
      <path d="M17.5 24h13M24 17v14" />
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

// A curling wave with a pearl of foam in each corner (same placement as the
// other realms' corners, shaped by the sea).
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
      fill="none" stroke={color} strokeWidth="1.4" strokeLinecap="round">
      <path d="M2 22V10C2 5.6 5.6 2 10 2h12" />
      <path d="M6 22v-8c0-3.3 2.7-6 6-6 2.2 0 4 1.8 4 4s-1.6 3-3 3" opacity=".7" />
      <circle cx="18.5" cy="6" r="1.3" fill={color} stroke="none" />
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
