// The reader's own score: its colour and hint.
import { C } from './theme'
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
