// Keyboard support for card-like elements that navigate on click.
export function clickable(onActivate, enabled = true) {
  if (!enabled) return {}
  return {
    role: 'link',
    tabIndex: 0,
    onClick: onActivate,
    onKeyDown: e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onActivate() } },
  }
}
