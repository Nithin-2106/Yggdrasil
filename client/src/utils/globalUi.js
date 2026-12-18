// Opens the app-wide overlays mounted in App.jsx (they listen for these).

/** The Ctrl+K command bar. */
export function openCommandBar() {
  window.dispatchEvent(new CustomEvent('ygg:command'))
}

/** "Pick something for me", optionally preset to one realm ('anime' | 'manga' | 'drama'). */
export function openPickForMe({ realm } = {}) {
  window.dispatchEvent(new CustomEvent('ygg:pick', { detail: { realm: realm || null } }))
}

/** "Ctrl K" or "⌘K", for hints. */
export function commandShortcutLabel() {
  const mac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent || '')
  return mac ? '⌘K' : 'Ctrl K'
}
