// Chips shared by Valhalla's poster cards and list rows: the "in my list"
// rune chip and the "N behind" chip.
import { C, FONT } from './theme'
import { STATUS_CONFIG } from './entryStatus'

// ── Chips ────────────────────────────────────────────────────────────────────
/** Status rune chip for a poster whose title is already in the list. */
export function InListChip({ status, isCompact, style }) {
  const cfg = STATUS_CONFIG[status]
  if (!cfg) return null
  return (
    <span
      title={`In your list: ${status}`}
      style={{
        position: 'absolute', zIndex: 2, display: 'inline-flex', alignItems: 'center', gap: 4,
        maxWidth: 'calc(100% - 16px)', boxSizing: 'border-box',
        padding: isCompact ? '2px 7px' : '3px 8px', borderRadius: 999,
        background: C.veil, border: `1px solid ${cfg.color}88`,
        boxShadow: `0 0 10px ${cfg.color}33`,
        fontFamily: FONT.display, fontWeight: 700, lineHeight: 1.3,
        fontSize: isCompact ? 8 : 9, letterSpacing: '0.1em', color: cfg.color,
        whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis',
        ...style,
      }}
    >
      <span aria-hidden="true" style={{ fontSize: isCompact ? 10 : 11, lineHeight: 1 }}>{cfg.rune}</span>
      <span className="val-sr">In my list: </span>
      {status.toUpperCase()}
    </span>
  )
}

/** "12 behind" / "Caught up" for a Reading entry; nothing when unknown. */
export function BehindChip({ behind, small, style }) {
  if (behind == null) return null
  const caught = behind === 0
  const color = caught ? C.green : C.primary
  return (
    <span
      title={caught ? 'You have read the latest released chapter' : `${behind} released chapter${behind === 1 ? '' : 's'} still to read`}
      style={{
        display: 'inline-flex', alignItems: 'center', gap: 5, alignSelf: 'flex-start',
        padding: small ? '2px 8px' : '3px 10px', borderRadius: 999,
        border: `1px solid ${color}55`, background: `${color}14`, color,
        fontFamily: FONT.display, fontSize: small ? 9.5 : 10.5, fontWeight: 700, letterSpacing: '0.08em',
        whiteSpace: 'nowrap', lineHeight: 1.4,
        ...style,
      }}
    >
      <svg width="10" height="10" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
        {caught ? <path d="M5 12.5l4.5 4.5L19 7" /> : <path d="M12 4v12M6 11l6 6 6-6M5 20h14" />}
      </svg>
      {caught ? 'Caught up' : `${behind} behind`}
    </span>
  )
}
