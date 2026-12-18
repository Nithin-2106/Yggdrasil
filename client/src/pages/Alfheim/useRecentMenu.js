// Keyboard and open/close logic for the recent-searches menu (RecentMenu in
// RecentSearches.jsx). The input stays focused throughout (combobox +
// listbox with aria-activedescendant): Up/Down move, Enter runs the
// highlighted search, Delete removes it, Escape closes.
import { useId, useState } from 'react'

/**
 * Wires a search input to its recent-searches menu.
 * `recents` is useRecentSearches('alfheim'); `query` is the input's value;
 * `onPick(q)` runs a search.
 */
export function useRecentMenu({ recents, query, onPick }) {
  const { recent, forget } = recents
  const baseId = useId()
  const [focused,   setFocused]   = useState(false)
  const [dismissed, setDismissed] = useState(false)
  const [active,    setActive]    = useState(-1)

  const open = focused && !dismissed && !query.trim() && recent.length > 0
  const idx  = open && active < recent.length ? active : -1
  const listId = `${baseId}-recent`
  const optionId = i => `${baseId}-recent-${i}`

  const close = () => { setDismissed(true); setActive(-1) }
  const pick  = q => { close(); onPick(q) }

  const onKeyDown = e => {
    if (!open) {
      // ↓ in an empty box brings the list back after Escape
      if (e.key === 'ArrowDown' && !query.trim() && recent.length && focused) {
        e.preventDefault(); setDismissed(false); setActive(0)
        return true
      }
      return false
    }
    const n = recent.length
    if (e.key === 'ArrowDown') { e.preventDefault(); setActive((idx + 1) % n); return true }
    if (e.key === 'ArrowUp')   { e.preventDefault(); setActive(idx <= 0 ? n - 1 : idx - 1); return true }
    if (e.key === 'Enter' && idx >= 0) { e.preventDefault(); pick(recent[idx]); return true }
    if (e.key === 'Delete' && idx >= 0) {
      e.preventDefault()
      forget(recent[idx])
      setActive(n - 1 > 0 ? Math.min(idx, n - 2) : -1)
      return true
    }
    if (e.key === 'Escape') {
      // Only the menu closes, not the mobile realm menu around it
      e.preventDefault(); e.stopPropagation()
      close()
      return true
    }
    return false
  }

  return {
    open, idx, listId, optionId, pick, recents,
    onKeyDown,
    // Spread onto the <input>
    inputProps: {
      role: 'combobox',
      'aria-autocomplete': 'list',
      'aria-expanded': open,
      'aria-controls': open ? listId : undefined,
      'aria-activedescendant': idx >= 0 ? optionId(idx) : undefined,
    },
    // Call from the input's onFocus / onChange
    onFocus: () => { setFocused(true); setDismissed(false); setActive(-1) },
    onType:  () => { setActive(-1); setDismissed(false) },
    // Spread onto the element wrapping the input and the menu: leaving it
    // (blur, tapping elsewhere) closes the menu
    wrapProps: {
      onBlur: e => { if (!e.currentTarget.contains(e.relatedTarget)) { setFocused(false); setActive(-1) } },
    },
  }
}
