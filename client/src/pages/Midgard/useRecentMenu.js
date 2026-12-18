// State and keyboard handling for the recent-searches list under a search
// field (RecentSearches.jsx renders the list).
import { useId, useRef, useState } from 'react'

/**
 * useRecentMenu({ recent, query, onPick }) → {
 *   open, listId, wrapProps (spread on the element holding the input and
 *   the menu), onInputKeyDown, pick(q), close(), focusInput()
 * }
 */
export function useRecentMenu({ recent, query, onPick }) {
  const listId = useId()
  const wrapRef = useRef(null)
  const [within, setWithin] = useState(false)
  const [dismissed, setDismissed] = useState(false)
  const open = within && !dismissed && !String(query || '').trim() && recent.length > 0

  const input = () => wrapRef.current?.querySelector('input')
  const picks = () => [...(wrapRef.current?.querySelectorAll('[data-recent-pick]') || [])]
  const focusInput = () => input()?.focus()
  const close = () => setDismissed(true)

  const pick = q => {
    setDismissed(true)
    focusInput()
    onPick(q)
  }

  const wrapProps = {
    ref: wrapRef,
    onFocus: () => setWithin(true),
    onBlur: e => {
      if (e.currentTarget.contains(e.relatedTarget)) return
      setWithin(false)
      setDismissed(false)
    },
    // Typing (then clearing) brings the list back
    onInput: () => setDismissed(false),
  }

  const onInputKeyDown = e => {
    if (e.key === 'ArrowDown') {
      if (!open) { if (!String(query || '').trim()) { setDismissed(false); e.preventDefault() } return }
      e.preventDefault()
      picks()[0]?.focus()
    } else if (e.key === 'Escape' && open) {
      e.preventDefault()
      e.stopPropagation()
      setDismissed(true)
    }
  }

  // Up/Down between the entries (Up from the first returns to the field)
  const onListKeyDown = e => {
    const items = picks()
    const i = items.indexOf(document.activeElement)
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      items[Math.min(i + 1, items.length - 1)]?.focus()
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      if (i <= 0) focusInput()
      else items[i - 1]?.focus()
    } else if (e.key === 'Escape') {
      e.preventDefault()
      e.stopPropagation()
      setDismissed(true)
      focusInput()
    }
  }

  return { open, listId, wrapProps, onInputKeyDown, onListKeyDown, pick, close, focusInput }
}
