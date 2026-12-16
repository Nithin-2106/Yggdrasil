// Keyboard support for card-like elements that act on click. They are links
// by default (they navigate); pass { role: 'button' } for ones that perform
// an action instead (pick a Top 10 entry, open an image).
export function clickable(onActivate, enabled = true, { role = 'link' } = {}) {
  if (!enabled) return {}
  return {
    role,
    tabIndex: 0,
    onClick: onActivate,
    onKeyDown: e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onActivate() } },
  }
}
