// "In my list" rune chip that sits on the realm's poster cards (Search,
// Archive, Dashboard rails). Signed out it doesn't show.
import { useRealm } from './realmContext'
import { FONT } from './fonts'

// Small dark-glass chip with the status rune (and the status, when roomy).
// Decorative: the card's link names the status (cardLabel).
export function ListStatusChip({ entry, compact = false, style }) {
  const { C, STATUS_CONFIG, rune } = useRealm()
  if (!entry) return null
  const cfg = STATUS_CONFIG[entry.status] || { color: C.gold, rune }
  return (
    <span aria-hidden="true" title={`In your list: ${entry.status}`} style={{
      position: 'absolute', display: 'inline-flex', alignItems: 'center', gap: 5,
      padding: compact ? '2px 6px' : '3px 9px 3px 7px', borderRadius: 999,
      background: C.veil, border: `1px solid ${cfg.color}88`,
      boxShadow: `0 0 10px ${cfg.color}33`,
      fontFamily: FONT.display, fontWeight: 600, lineHeight: 1.3, whiteSpace: 'nowrap',
      fontSize: compact ? 9 : 9.5, letterSpacing: '0.1em', color: cfg.color,
      maxWidth: 'calc(100% - 16px)', overflow: 'hidden', textOverflow: 'ellipsis', boxSizing: 'border-box',
      ...style,
    }}>
      <span style={{ fontSize: compact ? 11 : 12, lineHeight: 1 }}>{cfg.rune}</span>
      {!compact && <span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>{entry.status}</span>}
    </span>
  )
}
