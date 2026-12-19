// Constants and helpers shared by the three realm Dashboards.

// Canonical poster card size for the whole dashboard — Top10Card mirrors
// these exact dimensions so every horizontal rail feels consistent.
export const CARD_W = { compact: 108, full: 164 }
export const CARD_H = { compact: 154, full: 236 }
export const RADIUS = 12

export const sectionGap = isCompact => ({ marginBottom: isCompact ? 44 : 64 })

// The moving shimmer of loading placeholders
export const shimmerBg = C => ({
  background: `linear-gradient(110deg, ${C.surface} 30%, ${C.surfaceHover} 50%, ${C.surface} 70%)`,
  backgroundSize: '200% 100%', animation: 'shimmer 1.6s infinite',
})

// Read by screen readers only (live announcements)
export const srOnly = {
  position: 'absolute', width: 1, height: 1, padding: 0, margin: -1, overflow: 'hidden',
  clip: 'rect(0 0 0 0)', whiteSpace: 'nowrap', border: 0,
}

// Edit / Clear while a new Top 10 order saves
export const BUSY_BTN = { opacity: 0.5, cursor: 'wait' }

// Most recently touched first: updatedAt, falling back to createdAt
export const lastTouched = e => new Date(e.updatedAt || e.createdAt || 0).getTime() || 0

// Keyboard support for card-like elements that act on click. They read as
// links by default (they open a page); pass 'button' for ones that perform
// an action instead (add to a slot, pick a result).
export function clickable(onActivate, enabled = true, role = 'link') {
  if (!enabled) return {}
  return {
    role,
    tabIndex: 0,
    onClick: onActivate,
    onKeyDown: e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onActivate() } },
  }
}
