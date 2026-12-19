// client/src/pages/Valhalla/browse/icons.jsx

const svgBase = { fill: 'none', stroke: 'currentColor', strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true }

export function FilterIcon({ size = 15 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" {...svgBase} strokeWidth="1.9">
      <path d="M4 6h16M7 12h10M10 18h4" />
    </svg>
  )
}
export function XIcon({ size = 11 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" {...svgBase} strokeWidth="2.4">
      <path d="M6 6l12 12M18 6L6 18" />
    </svg>
  )
}
export function ChevronIcon({ size = 12, up = false }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" {...svgBase} strokeWidth="2.2" style={{ transform: up ? 'rotate(180deg)' : 'none', transition: 'transform .25s' }}>
      <path d="M6 9l6 6 6-6" />
    </svg>
  )
}
export function ArrowUpIcon({ size = 18 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" {...svgBase} strokeWidth="2">
      <path d="M12 19V5M6 11l6-6 6 6" />
    </svg>
  )
}
