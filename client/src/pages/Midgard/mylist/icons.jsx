// client/src/pages/Midgard/mylist/icons.jsx
// My List's line icons (they inherit the text colour)
// ── Icons ─────────────────────────────────────────────────────────────────────
const svgBase = { fill: 'none', stroke: 'currentColor', strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true }

export function CloseIcon({ size = 14 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" {...svgBase} strokeWidth="2">
      <path d="M6 6l12 12M18 6L6 18" />
    </svg>
  )
}

export function ArrowIcon({ dir = 'asc', size = 12 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" {...svgBase} strokeWidth="2.2">
      {dir === 'asc' ? <path d="M12 19V5M6 11l6-6 6 6" /> : <path d="M12 5v14M6 13l6 6 6-6" />}
    </svg>
  )
}

export function SortBothIcon({ size = 12 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" {...svgBase} strokeWidth="2">
      <path d="M8 10l4-4 4 4M8 14l4 4 4-4" />
    </svg>
  )
}

export function RewatchIcon({ size = 13 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" {...svgBase} strokeWidth="1.9">
      <path d="M20 12a8 8 0 1 1-2.3-5.6M20 4v5h-5" />
    </svg>
  )
}

export function StarIcon({ size = 12, color, filled = true }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" style={{ flexShrink: 0 }}>
      <path
        d="M12 2.8l2.75 5.9 6.45.75-4.78 4.4 1.27 6.37L12 17.02 6.31 20.22l1.27-6.37L2.8 9.45l6.45-.75z"
        fill={filled ? color : 'none'} stroke={color} strokeWidth="1.4" strokeLinejoin="round"
        opacity={filled ? 1 : 0.3}
      />
    </svg>
  )
}

export function CalendarIcon({ size = 12 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" {...svgBase} strokeWidth="1.8">
      <rect x="4" y="5" width="16" height="15" rx="3" /><path d="M8 3v4M16 3v4M4 10h16" />
    </svg>
  )
}

export function PencilIcon({ size = 15 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" {...svgBase} strokeWidth="1.8">
      <path d="M4 20h4L19 9l-4-4L4 16v4z" /><path d="M13.5 6.5l4 4" />
    </svg>
  )
}

export function CheckIcon({ size = 12 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" {...svgBase} strokeWidth="2.4">
      <path d="M5 12.5l4.5 4.5L19 7.5" />
    </svg>
  )
}
