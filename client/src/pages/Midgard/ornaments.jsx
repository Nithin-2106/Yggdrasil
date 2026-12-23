// Midgard's own ornaments: the world-serpent emblem and wave-curl corners

// Midgard's emblem: Jörmungandr coiled around the world, biting its tail.
export function SerpentEmblem({ size = 18, color, strokeWidth = 1.6, style }) {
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

// A curling wave with a pearl of foam in each corner (same placement as the
// other realms' corners, shaped by the sea).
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
      fill="none" stroke={color} strokeWidth="1.4" strokeLinecap="round">
      <path d="M2 22V10C2 5.6 5.6 2 10 2h12" />
      <path d="M6 22v-8c0-3.3 2.7-6 6-6 2.2 0 4 1.8 4 4s-1.6 3-3 3" opacity=".7" />
      <circle cx="18.5" cy="6" r="1.3" fill={color} stroke="none" />
    </svg>
  ))
}
