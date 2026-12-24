// The round shield's ten boards, as SVG paths in a 48 x 48 box
const at = (deg, r) => { const a = (deg - 90) * Math.PI / 180; return `${(24 + Math.cos(a) * r).toFixed(2)} ${(24 + Math.sin(a) * r).toFixed(2)}` }
const INNER = 11.5, OUTER = 20, GAP = 2.2, TWIST = 30

// One board: out along a curve, round the rim, and back in along the next
export const BOARDS = Array.from({ length: 10 }, (_, i) => {
  const a = i * 36 + GAP, b = (i + 1) * 36 - GAP
  return `M${at(a - TWIST, INNER)}Q${at(a - 4, 14.5)} ${at(a, OUTER)}A${OUTER} ${OUTER} 0 0 1 ${at(b, OUTER)}Q${at(b - 4, 14.5)} ${at(b - TWIST, INNER)}Z`
})
export const RIVETS = Array.from({ length: 5 }, (_, i) => `M${at(i * 72, 21.9)}h0`).join('')
