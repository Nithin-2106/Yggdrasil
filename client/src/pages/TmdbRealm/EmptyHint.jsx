// A short, on-theme hint for an empty area, with one action (and an optional
// quieter second one). An action is { label, onClick } or { label, to }; `to`
// is a realm link such as '?page=Archive'.
import { Link } from 'react-router-dom'
import { useRealm } from './realmContext'
import { FONT } from './fonts'

function HintAction({ action, primary }) {
  const { C, nav } = useRealm()
  const style = {
    display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 8,
    minHeight: 44, padding: '0 22px', borderRadius: 999, boxSizing: 'border-box',
    fontFamily: FONT.display, fontSize: 11, fontWeight: 700, letterSpacing: '0.18em', textTransform: 'uppercase',
    textDecoration: 'none', cursor: 'pointer', whiteSpace: 'nowrap',
    color: primary ? C.bg : C.gold,
    background: primary ? `linear-gradient(135deg, ${C.gold}, ${C.goldDeep})` : C.goldSoft,
    border: primary ? 'none' : `1px solid ${C.borderGold}`,
    boxShadow: primary ? `0 0 18px ${C.gold}2e` : 'none',
    WebkitTapHighlightColor: 'transparent', touchAction: 'manipulation',
  }
  if (action.to) return <Link to={action.to} state={nav} style={style}>{action.label}</Link>
  return <button type="button" onClick={action.onClick} style={style}>{action.label}</button>
}

export default function EmptyHint({ title, text, action, secondary, compact = false, style }) {
  const { C, Emblem } = useRealm()
  return (
    <div style={{
      padding: compact ? '36px 16px' : '52px 24px', textAlign: 'center',
      display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 12,
      ...style,
    }}>
      <Emblem size={compact ? 36 : 44} color={C.gold} strokeWidth={1} style={{ opacity: 0.5 }} />
      {title && (
        <div style={{
          fontFamily: FONT.display, fontSize: compact ? 12 : 13, fontWeight: 700,
          letterSpacing: compact ? '0.16em' : '0.22em', color: C.text, textTransform: 'uppercase',
          overflowWrap: 'anywhere',
        }}>{title}</div>
      )}
      {text && (
        <div style={{
          fontFamily: FONT.story, fontStyle: 'italic', fontSize: compact ? 17 : 19,
          color: C.textMuted, lineHeight: 1.45, maxWidth: 440, overflowWrap: 'anywhere',
        }}>{text}</div>
      )}
      {(action || secondary) && (
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', justifyContent: 'center', marginTop: 4 }}>
          {action && <HintAction action={action} primary />}
          {secondary && <HintAction action={secondary} />}
        </div>
      )}
    </div>
  )
}
