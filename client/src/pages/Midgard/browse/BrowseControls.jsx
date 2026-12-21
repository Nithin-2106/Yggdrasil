// client/src/pages/Midgard/browse/BrowseControls.jsx
// The filter controls: sort tabs, realm pills and the genre / year pickers
import { useState, useId } from 'react'
import { C, FONT } from '../theme'
import { RuneStone } from '../ornaments'
import { EASE } from './browseConfig'
import { srOnly } from './styles'

// Rune-marked tab in a segmented control; gold glow + underline when active.
export function SortTab({ mode, active, onClick, isCompact }) {
  const [hovered, setHovered] = useState(false)
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      style={{
        position: 'relative', flexShrink: 0,
        display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: isCompact ? 8 : 10,
        minHeight: 44, padding: isCompact ? '0 12px' : '0 22px 0 16px',
        borderRadius: 999, border: 'none', background: 'transparent', cursor: 'pointer',
        fontFamily: FONT.display, fontSize: isCompact ? 10.5 : 11, fontWeight: 600,
        letterSpacing: isCompact ? '0.14em' : '0.2em', textTransform: 'uppercase', whiteSpace: 'nowrap',
        color: active ? C.gold : hovered ? C.text : C.textMuted,
      }}
    >
      {/* active fill */}
      <span aria-hidden="true" style={{
        position: 'absolute', inset: 0, borderRadius: 999,
        background: `radial-gradient(120% 140% at 50% 120%, ${C.gold}26, transparent 65%), linear-gradient(180deg, rgba(238,199,114,0.08), rgba(238,199,114,0.02))`,
        border: `1px solid ${C.gold}55`,
        boxShadow: `0 0 22px ${C.gold}22, inset 0 1px 0 rgba(255,255,255,0.06)`,
        opacity: active ? 1 : 0, transition: 'opacity .3s ease',
      }} />
      {/* hover fill */}
      <span aria-hidden="true" style={{
        position: 'absolute', inset: 0, borderRadius: 999, background: 'rgba(255,255,255,0.04)',
        opacity: hovered && !active ? 1 : 0, transition: 'opacity .2s ease',
      }} />
      {/* gold underline */}
      <span aria-hidden="true" style={{
        position: 'absolute', left: '26%', right: '26%', bottom: 5, height: 2, borderRadius: 2,
        background: `linear-gradient(90deg, transparent, ${C.gold}, transparent)`,
        boxShadow: `0 0 10px ${C.gold}aa`,
        transform: active ? 'scaleX(1)' : 'scaleX(0)', transformOrigin: 'center',
        transition: `transform .4s ${EASE}`,
      }} />
      <span style={{ position: 'relative', display: 'inline-flex', opacity: active ? 1 : 0.6, transition: 'opacity .3s' }}>
        <RuneStone rune={mode.rune} color={active ? C.gold : C.textMuted} size={isCompact ? 22 : 24} />
      </span>
      <span style={{ position: 'relative' }}>{isCompact ? mode.short : <><span className="browse-tab-long">{mode.label}</span><span className="browse-tab-short">{mode.short}</span></>}</span>
    </button>
  )
}

export function TypePill({ filter, active, onClick, isCompact }) {
  const [hovered, setHovered] = useState(false)
  const c = filter.color
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      style={{
        flexShrink: 0,
        display: 'inline-flex', alignItems: 'center', gap: 8, whiteSpace: 'nowrap',
        minHeight: isCompact ? 44 : 36, padding: '0 16px',
        borderRadius: 999, cursor: 'pointer',
        fontFamily: FONT.display, fontSize: 10.5, fontWeight: 600,
        letterSpacing: '0.16em', textTransform: 'uppercase',
        color: active ? C.bg : c,
        background: active ? `linear-gradient(135deg, ${c}, ${c}cc)` : hovered ? `${c}1e` : `${c}0d`,
        border: `1px solid ${active ? c : hovered ? c + '88' : c + '40'}`,
        boxShadow: active ? `0 0 16px ${c}55` : 'none',
      }}
    >
      <span aria-hidden="true" style={{
        width: 6, height: 6, borderRadius: '50%', flexShrink: 0,
        background: active ? C.bg : c, opacity: active ? 0.7 : 0.9,
      }} />
      {filter.label}
    </button>
  )
}

// Genre / year picker: a native <select> (keyboard and screen-reader
// friendly, the phone's own picker) dressed in the realm's glass.
export function FilterSelect({ label, value, onChange, options, anyLabel, isCompact }) {
  const id = useId()
  const on = value != null && value !== ''
  return (
    <div style={{ position: 'relative', display: 'flex', alignItems: 'center', minWidth: 0 }}>
      <label htmlFor={id} style={srOnly}>{label}</label>
      <select
        id={id}
        className="mid-br-select"
        value={on ? String(value) : ''}
        onChange={e => onChange(e.target.value || null)}
        style={{
          appearance: 'none', WebkitAppearance: 'none', MozAppearance: 'none',
          width: '100%', minWidth: 0, boxSizing: 'border-box',
          height: isCompact ? 44 : 38, padding: '0 38px 0 16px', borderRadius: 999, cursor: 'pointer',
          fontFamily: FONT.display, fontSize: isCompact ? 12 : 11.5, fontWeight: 600, letterSpacing: '0.08em',
          color: on ? C.gold : C.textMuted,
          background: on ? `radial-gradient(120% 140% at 50% 120%, ${C.gold}1f, transparent 65%), rgba(9,16,21,0.78)` : 'rgba(9,16,21,0.7)',
          border: `1px solid ${on ? C.gold + '77' : C.borderGold}`,
          boxShadow: on ? `0 0 14px ${C.gold}1c` : 'none',
          textOverflow: 'ellipsis', whiteSpace: 'nowrap',
        }}
      >
        <option value="">{anyLabel}</option>
        {options.map(o => <option key={o.value} value={String(o.value)}>{o.label}</option>)}
      </select>
      <svg aria-hidden="true" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke={on ? C.gold : C.textMuted} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"
        style={{ position: 'absolute', right: 15, top: '50%', transform: 'translateY(-50%)', pointerEvents: 'none' }}>
        <path d="M6 9l6 6 6-6" />
      </svg>
    </div>
  )
}
