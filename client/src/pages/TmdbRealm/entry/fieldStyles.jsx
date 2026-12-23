// The form's field styling: inputs that light up while focused, labels with
// a rune, pill buttons and single-choice chips.
import { useState } from 'react'
import { useRealm } from '../realmContext'
import { FONT } from '../fonts'

export function useFieldStyles(isCompact) {
  const { C } = useRealm()
  const [focusedField, setFocused]  = useState('')

  const inputStyle = (field) => ({
    width: '100%', minHeight: 42, padding: '9px 14px', background: C.input, borderRadius: 10,
    border: `1px solid ${focusedField === field ? C.primary + '99' : C.borderPrimary}`,
    color: C.text, fontSize: isCompact ? 16 : 14, fontFamily: 'inherit', outline: 'none', colorScheme: 'dark',
    boxSizing: 'border-box', transition: 'border-color .2s, box-shadow .2s',
    boxShadow: focusedField === field ? `0 0 0 3px ${C.primary}1a` : 'none',
    MozAppearance: 'textfield',
  })
  const focusProps = field => ({ onFocus: () => setFocused(field), onBlur: () => setFocused('') })

  const lbl = { fontSize: 10, letterSpacing: '0.24em', color: C.textMuted, textTransform: 'uppercase', fontFamily: FONT.display, fontWeight: 600, marginBottom: 8, display: 'flex', alignItems: 'center', gap: 8 }
  const runeMark = r => <span aria-hidden="true" style={{ color: C.gold, fontSize: 12 }}>{r}</span>

  const pill = (color, solid) => ({
    fontFamily: FONT.display, fontSize: 11, fontWeight: 600, letterSpacing: '0.18em',
    color: solid ? C.bg : color,
    background: solid ? `linear-gradient(135deg, ${color}, ${color}cc)` : `${color}14`,
    border: `1px solid ${solid ? color : color + '55'}`, borderRadius: 999,
    padding: '0 24px', minHeight: 44, width: isCompact ? '100%' : 'auto',
    cursor: 'pointer', transition: 'all .2s',
  })

  // Small single-choice chip in the status chips' style (no rune)
  const chip = (label, color, on, onClick, key) => (
    <button
      key={key} type="button" role="radio" aria-checked={on} onClick={onClick}
      style={{
        minHeight: isCompact ? 44 : 38, padding: '0 14px', borderRadius: 999, cursor: 'pointer',
        fontFamily: FONT.display, fontSize: 11, fontWeight: 600, letterSpacing: '0.08em',
        color: on ? C.bg : color,
        background: on ? color : `${color}10`,
        border: `1px solid ${on ? color : color + '44'}`,
        boxShadow: on ? `0 0 16px ${color}55` : 'none',
        transition: 'all .2s',
      }}
    >{label}</button>
  )

  return { inputStyle, focusProps, lbl, runeMark, pill, chip }
}
