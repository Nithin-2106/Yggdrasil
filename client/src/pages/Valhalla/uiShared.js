// Non-component helpers behind ui.jsx: the reader's score colour and hint,
// the empty-state action style and the recent-searches dropdown hook.
import { useId, useState } from 'react'
import { C, FONT } from './theme'
import { ratingColor, ratingLabel } from '../../utils/display'

// ── The reader's own score ───────────────────────────────────────────────────
/** Colour for the reader's /10 score (dim when there is none). */
export function myScoreColor(r) {
  return (r ? ratingColor(r) : null) || C.textDim
}

/** "8 out of 10, Great" for titles and screen readers. */
export function myScoreHint(r) {
  if (!r) return 'Not rated'
  const label = ratingLabel(r)
  return `${r} out of 10${label ? `, ${label}` : ''}`
}

export const hintActionStyle = {
  display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 8,
  fontFamily: FONT.display, fontSize: 11, fontWeight: 600, letterSpacing: '0.2em', textTransform: 'uppercase',
  color: C.gold, background: C.goldSoft, textDecoration: 'none',
  border: `1px solid ${C.borderGold}`, borderRadius: 999,
  padding: '0 22px', minHeight: 44, cursor: 'pointer', boxSizing: 'border-box', maxWidth: '100%',
}

/**
 * State, keyboard and ARIA wiring for a search field with a recent-searches
 * dropdown. It opens while the field is focused and empty; the field is a
 * combobox and the list a listbox whose last option is "Clear". Arrow keys
 * move, Enter runs (or clears), Delete forgets the highlighted one, Escape
 * closes.
 *
 *   const rd = useRecentDropdown({ recent, forget, clear, query, onPick })
 *   <input {...rd.inputProps} onKeyDown={e => { if (!rd.onKeyDown(e)) ... }} />
 *   {rd.open && <RecentSearchList {...rd.listProps} />}
 */
export function useRecentDropdown({ recent, forget, clear, query, onPick }) {
  const listId = useId()
  const [focused, setFocused]     = useState(false)
  const [dismissed, setDismissed] = useState(false)
  const [rawActive, setActive]    = useState(-1)
  const open  = focused && !dismissed && !String(query || '').trim() && recent.length > 0
  const count = recent.length + 1 // + Clear
  const active = open && rawActive < count ? rawActive : -1
  const optionId = i => `${listId}-opt-${i}`

  const close = () => { setDismissed(true); setActive(-1) }
  const choose = i => {
    if (i < 0) return false
    if (i === recent.length) { clear(); setActive(-1) }
    else { close(); onPick(recent[i]) }
    return true
  }
  const remove = q => { forget(q); setActive(-1) }

  const onKeyDown = e => {
    if (!open) {
      // Escape closed it; an arrow key opens it again
      if (e.key === 'ArrowDown' && dismissed && focused && !String(query || '').trim() && recent.length) {
        e.preventDefault(); setDismissed(false); setActive(0); return true
      }
      return false
    }
    if (e.key === 'ArrowDown') { e.preventDefault(); setActive((active + 1) % count); return true }
    if (e.key === 'ArrowUp')   { e.preventDefault(); setActive(active <= 0 ? count - 1 : active - 1); return true }
    if (e.key === 'Escape')    { e.preventDefault(); e.stopPropagation(); close(); return true }
    if (e.key === 'Enter' && active >= 0) { e.preventDefault(); return choose(active) }
    if (e.key === 'Delete' && active >= 0 && active < recent.length) {
      e.preventDefault(); forget(recent[active]); setActive(Math.min(active, recent.length - 2)); return true
    }
    return false
  }

  return {
    open,
    onKeyDown,
    dismiss: close,
    inputProps: {
      role: 'combobox',
      'aria-expanded': open,
      'aria-controls': open ? listId : undefined,
      'aria-autocomplete': 'none',
      'aria-activedescendant': active >= 0 ? optionId(active) : undefined,
      onFocus: () => { setFocused(true); setDismissed(false); setActive(-1) },
      onBlur:  () => { setFocused(false); setActive(-1) },
    },
    listProps: { id: listId, recent, active, optionId, onPick: choose, onForget: remove, setActive },
  }
}
