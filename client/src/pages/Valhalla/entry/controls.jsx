// client/src/pages/Valhalla/entry/controls.jsx
import { useState } from 'react'
import { useMediaQuery } from '../../../hooks/useMediaQuery'
import { C, FONT } from '../theme'
import { myRatingColor } from '../entryStatus'

// ── Rating slider ─────────────────────────────────────────────────────────────
// Desktop: one bar of 19 half-point segments with a hover preview.
// Phones: those segments would be ~10px wide, so it becomes ten whole-number
// buttons (two rows of five) plus a "+½" toggle. Hover previews only run
// on devices that really hover, so they never stick after a tap.
export function RatingSlider({ value, onChange, isCompact }) {
  const canHover = useMediaQuery('(hover: hover)')
  const [hovered, setHovered] = useState(null)
  const preview  = canHover ? hovered : null
  const display  = preview !== null ? preview : value
  const hoverProps = step => canHover ? {
    onPointerEnter: e => { if (e.pointerType === 'mouse') setHovered(step) },
    onPointerLeave: () => setHovered(null),
  } : {}

  const header = (
    <div style={{ display: 'flex', alignItems: 'baseline', gap: 6, marginBottom: 14 }}>
      <span style={{ fontFamily: FONT.display, fontSize: 44, fontWeight: 700, color: myRatingColor(display), lineHeight: 1, transition: 'color .15s', textShadow: display ? `0 0 24px ${myRatingColor(display)}55` : 'none' }}>
        {display || '—'}
      </span>
      <span style={{ fontSize: 13, color: C.textDim, fontFamily: FONT.display }}>/10</span>
    </div>
  )

  const clearBtn = value ? (
    <button
      type="button"
      className="val-rating-clear"
      onClick={() => onChange(null)}
      style={{ marginTop: 6, minHeight: 44, fontSize: 10, letterSpacing: '0.15em', color: C.textMuted, background: 'transparent', border: 'none', cursor: 'pointer', fontFamily: FONT.display, padding: '0 4px' }}
    >× Clear rating</button>
  ) : null

  if (isCompact) {
    const whole = value ? Math.floor(value) : null
    const half  = !!value && value % 1 !== 0
    return (
      <div>
        {header}
        <div role="group" aria-label="My rating" style={{ display: 'grid', gridTemplateColumns: 'repeat(5, minmax(0, 1fr))', gap: 6 }}>
          {Array.from({ length: 10 }, (_, i) => i + 1).map(n => {
            const lit = whole !== null && n <= whole
            const col = myRatingColor(n)
            return (
              <button
                key={n}
                type="button"
                // Same whole number again clears; otherwise keep the half if set
                onClick={() => onChange(whole === n ? (half ? n : null) : (half && n < 10 ? n + 0.5 : n))}
                aria-label={`Rate ${n}`}
                aria-pressed={whole === n}
                style={{
                  minHeight: 44, minWidth: 0, padding: 0, borderRadius: 10, cursor: 'pointer',
                  fontFamily: FONT.display, fontSize: 15, fontWeight: 700,
                  color: lit ? C.bg : C.textMuted,
                  background: lit ? col : 'rgba(255,255,255,0.04)',
                  border: `1px solid ${lit ? col : 'rgba(255,255,255,0.1)'}`,
                  boxShadow: whole === n ? `0 0 12px ${col}66` : 'none',
                  WebkitTapHighlightColor: 'transparent', touchAction: 'manipulation',
                }}
              >{n}</button>
            )
          })}
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginTop: 8, flexWrap: 'wrap' }}>
          <button
            type="button"
            onClick={() => onChange(half ? whole : whole + 0.5)}
            disabled={!value || whole >= 10}
            aria-pressed={half}
            style={{
              minHeight: 44, padding: '0 18px', borderRadius: 999, cursor: !value || whole >= 10 ? 'not-allowed' : 'pointer',
              fontFamily: FONT.display, fontSize: 12, fontWeight: 600, letterSpacing: '0.12em',
              color: half ? C.bg : C.primary,
              background: half ? C.primary : C.primarySoft,
              border: `1px solid ${half ? C.primary : C.primary + '55'}`,
              opacity: !value || whole >= 10 ? 0.45 : 1,
              WebkitTapHighlightColor: 'transparent', touchAction: 'manipulation',
            }}
          >+ ½</button>
          {clearBtn}
        </div>
      </div>
    )
  }

  const steps = []
  for (let i = 1; i <= 10; i += 0.5) steps.push(i)

  return (
    <div>
      {header}
      <div role="group" aria-label="My rating" onPointerLeave={() => setHovered(null)} style={{ display: 'flex', gap: 3, width: '100%' }}>
        {steps.map((step, i) => {
          const isActive = value && step <= value
          const isHov    = preview !== null && step <= preview
          const col      = myRatingColor(step)
          const isWhole  = step % 1 === 0
          const lit      = isHov || isActive
          return (
            <button
              key={step}
              type="button"
              onClick={() => onChange(value === step ? null : step)}
              {...hoverProps(step)}
              aria-label={`Rate ${step}`}
              aria-pressed={value === step}
              title={step.toString()}
              style={{
                flex: isWhole ? '2 1 0' : '1 1 0',
                minWidth: 0,
                height: 32,
                background: lit ? col : 'rgba(255,255,255,0.04)',
                border: `1px solid ${lit ? col : 'rgba(255,255,255,0.08)'}`,
                borderRadius: i === 0 ? '8px 2px 2px 8px' : i === steps.length - 1 ? '2px 8px 8px 2px' : 2,
                boxShadow: lit ? `0 0 10px ${col}55` : 'none',
                cursor: 'pointer', transition: 'all .1s', position: 'relative',
                padding: 0,
              }}
            >
              {isWhole && (
                <span style={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', fontSize: 10, fontFamily: FONT.display, color: lit ? C.bg : C.textDim, fontWeight: 700 }}>
                  {step}
                </span>
              )}
            </button>
          )
        })}
      </div>
      {clearBtn}
    </div>
  )
}

// ── Re-read stepper ───────────────────────────────────────────────────────────
export function Stepper({ value, onChange, min = 0, labelId }) {
  const btnStyle = {
    width: 44, height: 44, borderRadius: '50%', flexShrink: 0,
    display: 'grid', placeItems: 'center',
    background: C.input, border: `1px solid ${C.borderPrimary}`,
    color: C.primary, fontSize: 18, fontFamily: FONT.display,
    cursor: 'pointer', userSelect: 'none', transition: 'border-color .15s, background .15s',
  }
  return (
    <div role="group" aria-labelledby={labelId} style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
      <button type="button" aria-label="One fewer" onClick={() => onChange(Math.max(min, (value || 0) - 1))} className="val-step-btn" style={btnStyle}>−</button>
      <span aria-live="polite" style={{ minWidth: 30, textAlign: 'center', fontFamily: FONT.display, fontSize: 20, fontWeight: 700, color: C.text }}>
        {value || 0}
      </span>
      <button type="button" aria-label="One more" onClick={() => onChange((value || 0) + 1)} className="val-step-btn" style={btnStyle}>+</button>
    </div>
  )
}
