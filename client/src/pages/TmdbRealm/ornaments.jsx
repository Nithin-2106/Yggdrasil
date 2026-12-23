// Mythic ornaments the realms share: a small Yggdrasil glyph, rune-stone
// badges and an interlaced knot rule. (Each realm draws its own emblem and
// corners.) All SVG; no emoji, no hate-adopted symbols.
import { FONT } from './fonts'

export function TreeGlyph({ size = 16, color = 'currentColor', style }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" style={{ flexShrink: 0, ...style }}
      fill="none" stroke={color} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 22V10M12 14l-4-3M12 12l4-3M12 17l-3 3M12 17l3 3" />
      <path d="M12 3c-4 0-7 2.4-7 5.4 0 1.6 1 2.9 2.6 3.6M12 3c4 0 7 2.4 7 5.4 0 1.6-1 2.9-2.6 3.6" />
    </svg>
  )
}

// A rune carved into a small diamond stone.
export function RuneStone({ rune, color, size = 26 }) {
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
export function KnotRule({ color, style }) {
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
