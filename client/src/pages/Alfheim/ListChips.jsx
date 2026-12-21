// The "in my list" rune chip that sits on Alfheim's poster cards
import { C, FONT } from './theme'
import { STATUS_CONFIG } from './entryShared'
import { useListStatus } from './listStore'

const SHORT_STATUS = { 'Plan to Watch': 'Planned' }

/** Small rune chip on a poster: "ᚹ Watching". Renders nothing when not in the list. */
export function InListChip({ anilistId, compact = false, style }) {
  const status = useListStatus(anilistId)
  if (!status) return null
  const cfg = STATUS_CONFIG[status] || { color: C.primary, rune: 'ᚨ' }
  const label = compact ? (SHORT_STATUS[status] || status) : status
  return (
    <span
      title={`In your list: ${status}`}
      style={{
        position: 'absolute', zIndex: 2,
        display: 'inline-flex', alignItems: 'center', gap: 5, maxWidth: 'calc(100% - 16px)', boxSizing: 'border-box',
        padding: compact ? '2px 7px 2px 5px' : '3px 9px 3px 6px', borderRadius: 999,
        background: C.veil, border: `1px solid ${cfg.color}88`,
        boxShadow: `0 0 12px ${cfg.color}33`,
        fontFamily: FONT.display, fontWeight: 600, fontSize: compact ? 8 : 9, letterSpacing: '0.1em',
        color: cfg.color, lineHeight: 1.3, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis',
        textTransform: 'uppercase', pointerEvents: 'none',
        ...style,
      }}
    >
      <span aria-hidden="true" style={{
        width: compact ? 13 : 15, height: compact ? 13 : 15, flexShrink: 0, display: 'inline-grid', placeItems: 'center',
        borderRadius: 3, transform: 'rotate(45deg)', border: `1px solid ${cfg.color}99`, background: `${cfg.color}1f`,
      }}>
        <span style={{ transform: 'rotate(-45deg)', fontSize: compact ? 8 : 9, lineHeight: 1 }}>{cfg.rune}</span>
      </span>
      <span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>{label}</span>
    </span>
  )
}
