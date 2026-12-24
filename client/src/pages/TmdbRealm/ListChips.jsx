// "In my list" rune chip that sits on the realm's poster cards (Search,
// Archive, Dashboard rails). Signed out it doesn't show.
import { useRealm } from './realmContext'
import { FONT } from './fonts'

// Small dark-glass chip with the status rune (and the status, when roomy).
// Decorative: the card's link names the status (cardLabel).
export function ListStatusChip({ entry, compact = false, mark = false, style }) {
  const { C, STATUS_CONFIG, rune } = useRealm()
  if (!entry) return null
  const cfg = STATUS_CONFIG[entry.status] || { color: C.gold, rune }
  return (
    <span aria-hidden="true" title={`In your list: ${entry.status}`} style={{
      position: 'absolute', display: 'inline-flex', alignItems: 'center', gap: 5,
      padding: mark ? '2px 6px' : compact ? '2px 7px' : '3px 9px 3px 7px', borderRadius: 999,
      background: C.veil, border: `1px solid ${cfg.color}88`,
      boxShadow: `0 0 10px ${cfg.color}33`,
      fontFamily: FONT.display, fontWeight: 600, lineHeight: 1.3, whiteSpace: 'nowrap',
      fontSize: 'max(9.5px, var(--fs-badge))', letterSpacing: 'min(0.1em, var(--ls-max))', textTransform: compact ? 'uppercase' : undefined, color: cfg.color,
      maxWidth: 'calc(100% - 16px)', overflow: 'hidden', textOverflow: 'ellipsis', boxSizing: 'border-box',
      ...style,
    }}>
      {(mark || !compact) && <span style={{ fontSize: 12, lineHeight: 1 }}>{cfg.rune}</span>}
      {!mark && <span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>{compact && /^Plan/.test(entry.status) ? 'Planned' : entry.status}</span>}
    </span>
  )
}
