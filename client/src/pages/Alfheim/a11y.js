// Keyboard support for card-like elements that act on click. They read as
// links by default (they open a page); pass { role: 'button' } for ones that
// perform an action instead (add to a slot, pick a result).
export function clickable(onActivate, enabled = true, { role = 'link' } = {}) {
  if (!enabled) return {}
  return {
    role,
    tabIndex: 0,
    onClick: onActivate,
    onKeyDown: e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onActivate() } },
  }
}
