// client/src/pages/Alfheim/entry/Rating.jsx
// The entry form's rating control
import { useState } from 'react'
import { useMediaQuery } from '../../../hooks/useMediaQuery'
import { C, FONT } from '../theme'
import { myRatingColor } from '../entryShared'
import { ratingLabel } from '../../../utils/display'

// ── Rating ────────────────────────────────────────────────────────────────────
// Phones and tablets get a full-width slider with −/+ steppers (the 19-segment
// bar is ~10px a segment there). The segment bar stays on mouse devices; its
// hover preview only reacts to a real mouse, so a tap never leaves it stuck.
const RATING_MIN = 1, RATING_MAX = 10, RATING_STEP = 0.5

export default function RatingSlider({ value, onChange }) {
  const hoverCapable = useMediaQuery('(hover: hover) and (pointer: fine)')
  return (
    <div>
      {hoverCapable
        ? <RatingBar value={value} onChange={onChange} />
        : <RatingTouch value={value} onChange={onChange} />}
      {value && (
        <button
          type="button"
          className="alf-rating-clear"
          onClick={() => onChange(null)}
          style={{ marginTop: 6, fontSize: 10, letterSpacing: '0.15em', color: C.textMuted, background: 'transparent', border: 'none', cursor: 'pointer', fontFamily: FONT.display, padding: '0 4px', minHeight: 44 }}
        >× Clear rating</button>
      )}
    </div>
  )
}

function RatingValue({ display }) {
  return (
    <div style={{ display: 'flex', alignItems: 'baseline', flexWrap: 'wrap', gap: '4px 6px' }}>
      <span style={{ fontFamily: FONT.display, fontSize: 44, fontWeight: 700, color: myRatingColor(display), lineHeight: 1, transition: 'color .15s', textShadow: display ? `0 0 24px ${myRatingColor(display)}55` : 'none' }}>
        {display || '—'}
      </span>
      <span style={{ fontSize: 13, color: C.textDim, fontFamily: FONT.display }}>/10</span>
      {display ? (
        <span style={{ marginLeft: 6, fontFamily: FONT.display, fontSize: 10.5, fontWeight: 600, letterSpacing: '0.18em', textTransform: 'uppercase', color: myRatingColor(display) }}>
          {ratingLabel(display)}
        </span>
      ) : null}
    </div>
  )
}

function RatingBar({ value, onChange }) {
  const [hovered, setHovered] = useState(null)
  const steps = []
  for (let i = RATING_MIN; i <= RATING_MAX; i += RATING_STEP) steps.push(i)
  const display = hovered !== null ? hovered : value
  // Only a mouse previews; touch and pen pointers skip straight to the tap
  const enter = step => e => { if (e.pointerType === 'mouse') setHovered(step) }

  return (
    <div>
      <div style={{ marginBottom: 14 }}><RatingValue display={display} /></div>
      <div role="group" aria-label="My rating" onPointerLeave={() => setHovered(null)} style={{ display: 'flex', gap: 3, width: '100%' }}>
        {steps.map((step, i) => {
          const isActive = value && step <= value
          const isHov    = hovered !== null && step <= hovered
          const col      = myRatingColor(step)
          const isWhole  = step % 1 === 0
          const lit      = isHov || isActive
          return (
            <button
              key={step}
              type="button"
              onClick={() => onChange(value === step ? null : step)}
              onPointerEnter={enter(step)}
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
    </div>
  )
}

function RatingTouch({ value, onChange }) {
  const clamp = v => Math.min(RATING_MAX, Math.max(RATING_MIN, v))
  // From no rating, either step starts in the middle of the scale
  const step = dir => onChange(value == null ? 5 : clamp(value + dir * RATING_STEP))
  const unrated = value == null
  const col = value ? myRatingColor(value) : C.textDim
  const pct = value ? ((value - RATING_MIN) / (RATING_MAX - RATING_MIN)) * 100 : 0
  const btn = {
    width: 44, height: 44, borderRadius: '50%', flexShrink: 0, padding: 0,
    display: 'grid', placeItems: 'center',
    background: C.input, border: `1px solid ${C.borderPrimary}`,
    color: C.primary, fontSize: 20, fontFamily: FONT.display, lineHeight: 1,
    cursor: 'pointer', userSelect: 'none',
    WebkitTapHighlightColor: 'transparent', touchAction: 'manipulation',
  }
  return (
    <div>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginBottom: 12 }}>
        <div>
          <RatingValue display={value} />
          {unrated && (
            <div style={{ marginTop: 6, fontFamily: FONT.story, fontStyle: 'italic', fontSize: 14, color: C.textDim }}>
              Tap the bar to rate
            </div>
          )}
        </div>
        <div style={{ display: 'flex', gap: 10 }}>
          <button type="button" aria-label="Lower rating by half a point" onClick={() => step(-1)} disabled={value === RATING_MIN} style={{ ...btn, opacity: value === RATING_MIN ? 0.4 : 1 }}>−</button>
          <button type="button" aria-label="Raise rating by half a point" onClick={() => step(1)} disabled={value === RATING_MAX} style={{ ...btn, opacity: value === RATING_MAX ? 0.4 : 1 }}>+</button>
        </div>
      </div>
      <input
        type="range"
        // Unrated has no thumb: the bar sits at 5 underneath, so a tap that
        // lands on 5 changes nothing and fires no change event. The click
        // after any tap takes the value under the finger, 5 included.
        className={unrated ? 'alf-rating-range alf-rating-unrated' : 'alf-rating-range'}
        aria-label="My rating"
        aria-valuetext={value ? `${value} out of 10` : 'Not rated'}
        min={RATING_MIN} max={RATING_MAX} step={RATING_STEP}
        value={value ?? 5}
        onChange={e => onChange(Number(e.target.value))}
        onClick={e => { if (unrated) onChange(Number(e.currentTarget.value)) }}
        style={{
          '--alf-rate': col,
          '--alf-fill': `${pct}%`,
          opacity: value ? 1 : 0.55,
        }}
      />
      <div aria-hidden="true" style={{ display: 'flex', justifyContent: 'space-between', marginTop: 2, padding: '0 4px', fontFamily: FONT.display, fontSize: 10, color: C.textDim }}>
        <span>1</span><span>5</span><span>10</span>
      </div>
    </div>
  )
}
