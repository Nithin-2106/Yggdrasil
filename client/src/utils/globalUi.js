// Opens the app-wide overlays mounted in App.jsx (they listen for these).

/** "Pick something for me", optionally preset to one realm (a REALM_META key). */
export function openPickForMe({ realm } = {}) {
  window.dispatchEvent(new CustomEvent('ygg:pick', { detail: { realm: realm || null } }))
}

/** Opens the command bar (CommandBar.jsx), as Ctrl K does. */
export const openCommandBar = () => window.dispatchEvent(new Event('ygg:command'))

/** "Ctrl K" or "⌘K", for hints. */
export function commandShortcutLabel() {
  const mac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent || '')
  return mac ? '⌘K' : 'Ctrl K'
}
