// client/src/pages/Alfheim/mylist/ListStates.jsx
// What My List shows instead of entries: loading, a failed load, nothing to show
import { C, FONT } from '../theme'
import { ElvenStar, RuneStone } from '../ornaments'
import { RewatchIcon } from './icons'

export function EmptyNotice({ hint, compact }) {
  const color = hint.color || C.gold
  return (
    <div style={{ padding: compact ? '44px 16px' : '60px 24px', textAlign: 'center', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 14 }}>
      <RuneStone rune={hint.rune} color={color} size={compact ? 38 : 44} />
      <div style={{ fontFamily: FONT.story, fontStyle: 'italic', fontSize: compact ? 18 : 20, color: C.textMuted, maxWidth: 420, overflowWrap: 'anywhere', lineHeight: 1.4 }}>
        {hint.text}
      </div>
      <button
        type="button"
        onClick={hint.onAction}
        style={{
          display: 'inline-flex', alignItems: 'center', gap: 8, marginTop: 2,
          fontFamily: FONT.display, fontSize: 11, fontWeight: 600, letterSpacing: '0.2em', textTransform: 'uppercase',
          color: C.gold, background: 'rgba(242,207,126,0.06)',
          border: `1px solid ${C.borderGold}`, borderRadius: 999,
          padding: '0 22px', minHeight: 44, cursor: 'pointer',
          WebkitTapHighlightColor: 'transparent', touchAction: 'manipulation',
        }}
      >
        <ElvenStar size={13} color={C.gold} strokeWidth={1.8} />
        {hint.action}
      </button>
    </div>
  )
}

export function EmptyState({ hint, colSpan }) {
  return (
    <tr>
      <td colSpan={colSpan}>
        <EmptyNotice hint={hint} />
      </td>
    </tr>
  )
}

export function ListLoading() {
  return (
    <div role="status" style={{ padding: '64px 16px', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 14 }}>
      <span className="alf-ml-spin" style={{ display: 'inline-flex' }}>
        <ElvenStar size={38} color={C.gold} strokeWidth={1.1} style={{ opacity: 0.6 }} />
      </span>
      <span style={{ fontFamily: FONT.story, fontStyle: 'italic', fontSize: 19, color: C.textMuted }}>
        Loading the realm…
      </span>
    </div>
  )
}

export function ListLoadError({ onRetry }) {
  return (
    <div role="alert" style={{ padding: '64px 24px', textAlign: 'center', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 16 }}>
      <RuneStone rune="ᚾ" color={C.red} size={44} />
      <div style={{ fontFamily: FONT.story, fontStyle: 'italic', fontSize: 20, color: C.textMuted }}>
        Could not load your list
      </div>
      <button
        type="button"
        onClick={onRetry}
        style={{
          display: 'inline-flex', alignItems: 'center', gap: 8,
          fontFamily: FONT.display, fontSize: 11, fontWeight: 600, letterSpacing: '0.2em',
          color: C.primary, background: C.primarySoft,
          border: `1px solid ${C.primary}55`, borderRadius: 999,
          padding: '0 24px', minHeight: 44, cursor: 'pointer',
        }}
      >
        <RewatchIcon size={14} />
        RETRY
      </button>
    </div>
  )
}
