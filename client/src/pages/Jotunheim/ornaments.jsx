// Jotunheim's own ornaments: the mountain-giant emblem and ice-shard corners

// Jotunheim's emblem: a giant's face in a snow-capped mountain.
export function GiantEmblem({ size = 18, color, strokeWidth = 1.6, style }) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true" style={{ flexShrink: 0, ...style }}
      fill="none" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round">
      <path d="M4 42L15 20l4 5L27 5l17 37z" />
      <path d="M20.5 21l3.5 3.5 3-4 3 4.5 4-3" />
      <path d="M20 31l4 1.6M33 31l-4 1.6" />
      <path d="M26.5 32v4M22.5 39.5h8" />
    </svg>
  )
}

// Ice shards growing into each corner (same placement as the other realms'
// corners, shaped by frost).
export function Filigree({ color, size = 14, opacity = 0.7, inset = 6 }) {
  const base = { position: 'absolute', width: size, height: size, opacity, pointerEvents: 'none', zIndex: 3 }
  const corners = [
    { top: inset, left: inset, rot: 0 },
    { top: inset, right: inset, rot: 90 },
    { bottom: inset, right: inset, rot: 180 },
    { bottom: inset, left: inset, rot: 270 },
  ]
  return corners.map(({ rot, ...pos }, i) => (
    <svg key={i} viewBox="0 0 24 24" aria-hidden="true" style={{ ...base, ...pos, transform: `rotate(${rot}deg)` }}
      fill="none" stroke={color} strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round">
      <path d="M2 22V7l5-5h15" />
      <path d="M2 7l11 6-6-11" opacity=".7" />
      <path d="M17.5 4.2l1.8 1.8-1.8 1.8L15.7 6z" fill={color} stroke="none" />
    </svg>
  ))
}
