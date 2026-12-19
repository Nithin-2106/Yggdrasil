// client/src/pages/Midgard/entry/RatingSlider.jsx
import { useState, useRef } from 'react'
import { C, FONT } from '../theme'
import { myRatingColor } from '../entryShared'

// ── Rating slider ─────────────────────────────────────────────────────────────
// Hover previews only exist on devices that really hover; on touch screens
// the bar is 44px tall and can be tapped or dragged along (pan-y keeps the
// page scrollable). Each step stays a real button for keyboard users.
const canHover = typeof window !== 'undefined' && window.matchMedia?.('(hover: hover)').matches

export default function RatingSlider({ value, onChange, isCompact }) {
  const [hovered, setHovered] = useState(null)
  const [dragging, setDragging] = useState(null) // value previewed while dragging
  const drag = useRef(null)
  const steps = []
  for (let i = 1; i <= 10; i += 0.5) steps.push(i)
  const preview = dragging ?? hovered
  const display = preview !== null ? preview : value

  // The step under a pointer x-position (null when outside the bar)
  const stepAt = (e) => {
    const bar = e.currentTarget
    const rect = bar.getBoundingClientRect()
    const x = Math.min(Math.max(e.clientX, rect.left + 1), rect.right - 1)
    const el = document.elementFromPoint(x, rect.top + rect.height / 2)?.closest?.('[data-step]')
    return el && bar.contains(el) ? Number(el.dataset.step) : null
  }

  const onPointerDown = (e) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return
    const step = stepAt(e)
    if (step == null) return
    drag.current = { start: step, moved: false, startX: e.clientX }
    setDragging(step)
  }
  const onPointerMove = (e) => {
    if (!drag.current) return
    if (Math.abs(e.clientX - drag.current.startX) > 6 && !drag.current.moved) {
      drag.current.moved = true
      e.currentTarget.setPointerCapture?.(e.pointerId)
    }
    const step = stepAt(e)
    if (step != null) setDragging(step)
  }
  const onPointerUp = (e) => {
    if (!drag.current) return
    const step = stepAt(e) ?? dragging
    const tap = !drag.current.moved
    drag.current = null
    setDragging(null)
    if (step == null) return
    // Tapping the current score clears it, as before
    onChange(tap && value === step ? null : step)
  }
  const onPointerCancel = () => { drag.current = null; setDragging(null) }

  return (
    <div>
      <div style={{ display: 'flex', alignItems: 'baseline', gap: 6, marginBottom: 14 }}>
        <span style={{ fontFamily: FONT.display, fontSize: 44, fontWeight: 700, color: myRatingColor(display), lineHeight: 1, transition: 'color .15s', textShadow: display ? `0 0 24px ${myRatingColor(display)}55` : 'none' }}>
          {display || '—'}
        </span>
        <span style={{ fontSize: 13, color: C.textDim, fontFamily: FONT.display }}>/10</span>
      </div>
      <div
        role="group" aria-label="My rating"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerCancel}
        style={{ display: 'flex', gap: isCompact ? 2 : 3, width: '100%', touchAction: 'pan-y', userSelect: 'none', WebkitUserSelect: 'none' }}
      >
        {steps.map((step, i) => {
          const isActive = value && step <= value
          const isHov    = preview !== null && step <= preview
          const col      = myRatingColor(step)
          const isWhole  = step % 1 === 0
          const lit      = preview !== null ? isHov : isActive
          return (
            <button
              key={step}
              type="button"
              data-step={step}
              // Pointer taps are handled by the bar; this handles keyboard (detail 0)
              onClick={e => { if (e.detail === 0) onChange(value === step ? null : step) }}
              onMouseEnter={canHover ? () => setHovered(step) : undefined}
              onMouseLeave={canHover ? () => setHovered(null) : undefined}
              aria-label={`Rate ${step}`}
              aria-pressed={value === step}
              title={canHover ? step.toString() : undefined}
              style={{
                flex: isWhole ? '2 1 0' : '1 1 0',
                minWidth: 0,
                height: isCompact ? 44 : 34,
                background: lit ? col : 'rgba(255,255,255,0.04)',
                border: `1px solid ${lit ? col : 'rgba(255,255,255,0.08)'}`,
                borderRadius: i === 0 ? '8px 2px 2px 8px' : i === steps.length - 1 ? '2px 8px 8px 2px' : 2,
                boxShadow: lit ? `0 0 10px ${col}55` : 'none',
                cursor: 'pointer', transition: 'background .1s, border-color .1s', position: 'relative',
                padding: 0, WebkitTapHighlightColor: 'transparent',
              }}
            >
              {isWhole && (
                <span style={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', fontSize: 10, fontFamily: FONT.display, color: lit ? C.bg : C.textDim, fontWeight: 700, pointerEvents: 'none' }}>
                  {step}
                </span>
              )}
            </button>
          )
        })}
      </div>
      {value && (
        <button
          type="button"
          className="mid-rating-clear"
          onClick={() => onChange(null)}
          style={{ marginTop: 6, fontSize: 10, letterSpacing: '0.15em', color: C.textMuted, background: 'transparent', border: 'none', cursor: 'pointer', fontFamily: FONT.display, padding: '0 4px', minHeight: 44 }}
        >× Clear rating</button>
      )}
    </div>
  )
}
