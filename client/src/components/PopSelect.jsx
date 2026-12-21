// A styled dropdown for the shared dialogs: a button that opens a listbox
// popover. Options can come in groups, shown side by side (stacked on
// phones). Keyboard: arrows move (left / right jump between groups), Home /
// End, Enter or Space choose, Escape closes just the popover, Tab moves on,
// typing a letter jumps to the next option starting with it. Clicking
// outside closes it.
import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import './Features.css'

const Chevron = () => <svg className="yf-i yf-pop-chev" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6" /></svg>
const Tick = () => <svg className="yf-i" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>

/**
 * label: the visible field name
 * groups: [{ id, label?, options: [{ value, label, hint?, count? }], empty? }]
 *   `empty` is shown when a group has no options
 * value: the chosen value, or an array of them when `multiple`
 *   (in a multiple select, the value '' stands for "none": it clears)
 * onChange(value | values)
 * display: what the closed button shows
 */
export default function PopSelect({ label, groups, value, onChange, multiple = false, display, className = '' }) {
  const uid = useId()
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(-1)
  const [place, setPlace] = useState({ left: 0, up: false, maxHeight: 360 })
  const rootRef = useRef(null)
  const btnRef = useRef(null)
  const popRef = useRef(null)
  const listRef = useRef(null)
  const typed = useRef({ text: '', at: 0 })

  const flat = groups.flatMap((g, gi) => g.options.map((o, oi) => ({ ...o, gi, oi })))
  const optId = i => `${uid}-o${i}`
  const isOn = v => (multiple ? (v === '' ? !value.length : value.includes(v)) : value === v)

  const openList = useCallback(() => {
    const first = flat.findIndex(o => isOn(o.value))
    setActive(first >= 0 ? first : 0)
    setOpen(true)
  }, [flat, value]) // eslint-disable-line react-hooks/exhaustive-deps
  const close = useCallback((refocus = true) => {
    setOpen(false)
    if (refocus) btnRef.current?.focus({ preventScroll: true })
  }, [])

  const choose = i => {
    const o = flat[i]
    if (!o) return
    if (!multiple) { onChange(o.value); close(); return }
    if (o.value === '') onChange([])
    else onChange(value.includes(o.value) ? value.filter(v => v !== o.value) : [...value, o.value])
    setActive(i)
  }

  // Fit the popover in the viewport: shift it sideways, and open upward
  // when there's more room above.
  const measure = useCallback(() => {
    const root = rootRef.current
    const pop = popRef.current
    if (!root || !pop) return
    const r = root.getBoundingClientRect()
    const vw = document.documentElement.clientWidth || window.innerWidth
    const vh = window.innerHeight
    const pw = pop.offsetWidth
    let left = 0
    if (r.left + pw > vw - 8) left = vw - 8 - pw - r.left
    if (r.left + left < 8) left = 8 - r.left
    const below = vh - r.bottom - 14
    const above = r.top - 14
    const want = Math.min(listRef.current?.scrollHeight || 300, 420)
    // Downward unless that leaves too little room and above has more
    const up = below < Math.min(want, 240) && above > below
    setPlace({ left: Math.round(left), up, maxHeight: Math.max(140, Math.min(420, up ? above : below)) })
  }, [])
  useLayoutEffect(() => { if (open) measure() }, [open, measure])
  useEffect(() => {
    if (!open) return undefined
    listRef.current?.focus({ preventScroll: true })
    const onDown = e => {
      if (rootRef.current?.contains(e.target)) return
      setOpen(false)
      // A click on something that can't take focus (the dialog's background)
      // would leave focus on the page behind once the list goes: it returns
      // to the button, so Tab carries on inside the dialog
      if (!e.target.closest?.('button, a[href], input, select, textarea, [tabindex]')) {
        requestAnimationFrame(() => btnRef.current?.focus({ preventScroll: true }))
      }
    }
    window.addEventListener('resize', measure)
    document.addEventListener('pointerdown', onDown, true)
    return () => {
      window.removeEventListener('resize', measure)
      document.removeEventListener('pointerdown', onDown, true)
    }
  }, [open, measure])
  useEffect(() => {
    if (!open || active < 0) return
    document.getElementById(optId(active))?.scrollIntoView?.({ block: 'nearest' })
  }, [open, active, place]) // eslint-disable-line react-hooks/exhaustive-deps

  const moveGroup = dir => {
    const cur = flat[active]
    if (!cur || groups.length < 2) return
    for (let g = cur.gi + dir; g >= 0 && g < groups.length; g += dir) {
      const n = groups[g].options.length
      if (!n) continue
      const target = flat.findIndex(o => o.gi === g && o.oi === Math.min(cur.oi, n - 1))
      if (target >= 0) { setActive(target); return }
    }
  }

  const onListKey = e => {
    const last = flat.length - 1
    switch (e.key) {
      case 'ArrowDown': e.preventDefault(); setActive(a => Math.min(last, a + 1)); break
      case 'ArrowUp': e.preventDefault(); setActive(a => Math.max(0, a - 1)); break
      case 'ArrowRight': e.preventDefault(); moveGroup(1); break
      case 'ArrowLeft': e.preventDefault(); moveGroup(-1); break
      case 'Home': e.preventDefault(); setActive(0); break
      case 'End': e.preventDefault(); setActive(last); break
      case 'Enter': case ' ': e.preventDefault(); choose(active); break
      case 'Escape': e.preventDefault(); e.stopPropagation(); close(); break
      case 'Tab':
        // Back on the button, so Tab carries on from there
        btnRef.current?.focus({ preventScroll: true })
        setOpen(false)
        break
      default:
        if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
          const now = Date.now()
          typed.current = { text: (now - typed.current.at < 700 ? typed.current.text : '') + e.key.toLowerCase(), at: now }
          const q = typed.current.text
          const start = q.length > 1 ? active : active + 1
          for (let k = 0; k < flat.length; k++) {
            const i = (start + k) % flat.length
            if (String(flat[i].label).toLowerCase().replace(/^#/, '').startsWith(q)) { setActive(i); break }
          }
        }
    }
  }
  const onBtnKey = e => {
    if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && !open) { e.preventDefault(); openList() }
  }

  const labelId = `${uid}-l`
  const listId = `${uid}-lb`
  const offsets = groups.map((_, gi) => groups.slice(0, gi).reduce((sum, g) => sum + g.options.length, 0))
  return (
    <div className={`yf-pop ${className}`} ref={rootRef} data-yf-pop-open={open ? '' : undefined}>
      <span className="yf-pop-label" id={labelId}>{label}</span>
      <button
        type="button"
        ref={btnRef}
        className="yf-pop-btn"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listId : undefined}
        aria-labelledby={`${labelId} ${uid}-v`}
        onClick={() => (open ? close() : openList())}
        onKeyDown={onBtnKey}
      >
        <span className="yf-pop-val" id={`${uid}-v`}>{display}</span>
        <Chevron />
      </button>
      {open && (
        <div
          ref={popRef}
          className={`yf-pop-panel${place.up ? ' is-up' : ''}${groups.length > 1 ? ' is-cols' : ''}`}
          style={{ left: place.left, '--yf-pop-max': `${place.maxHeight}px`, '--yf-pop-cols': groups.length }}
        >
          <div
            ref={listRef}
            id={listId}
            className="yf-pop-list"
            role="listbox"
            tabIndex={-1}
            aria-labelledby={labelId}
            aria-multiselectable={multiple || undefined}
            aria-activedescendant={active >= 0 && flat[active] ? optId(active) : undefined}
            onKeyDown={onListKey}
          >
            {groups.map((g, gi) => (
              <div key={g.id} className="yf-pop-group" role="group" aria-labelledby={g.label ? `${uid}-g${g.id}` : undefined}>
                {g.label && <div className="yf-pop-gh" role="presentation" id={`${uid}-g${g.id}`}>{g.label}</div>}
                {g.options.map((o, oi) => {
                  const i = offsets[gi] + oi
                  const on = isOn(o.value)
                  return (
                    <div
                      key={o.value}
                      id={optId(i)}
                      role="option"
                      aria-selected={on}
                      className={`yf-pop-opt${i === active ? ' is-active' : ''}`}
                      onMouseDown={e => e.preventDefault()}
                      onMouseMove={() => { if (active !== i) setActive(i) }}
                      onClick={() => choose(i)}
                    >
                      <span className="yf-pop-tick" aria-hidden="true">{on && <Tick />}</span>
                      <span className="yf-pop-txt">
                        <span className="yf-pop-name">{o.label}</span>
                        {o.hint && <span className="yf-pop-hint">{o.hint}</span>}
                      </span>
                      {o.count != null && <span className="yf-pop-count">{o.count}</span>}
                    </div>
                  )
                })}
                {!g.options.length && g.empty && <div className="yf-pop-empty" role="presentation">{g.empty}</div>}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
