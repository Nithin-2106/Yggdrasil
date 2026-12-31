import { useRef } from 'react'
import { createPortal } from 'react-dom'
import { tmdbPosterProps } from '../../utils/display'
import { radioKeys } from '../../utils/radioKeys'
import { REGIONS, WHO } from '../../utils/legends'
import { useDialog } from '../../components/useDialog'
import { Throne } from '../../components/legends/Throne'
import { C, Filigree, VARS, useHall } from './look'
import './Legends.css'

export const Ico = ({ d }) => <svg className="lg-ico" viewBox="0 0 24 24" aria-hidden="true"><path d={d} /></svg>
export const PLUS = 'M12 5v14M5 12h14', CROSS = 'M6 6l12 12M18 6 6 18', BACK = 'M15 5l-7 7 7 7', ON = 'M9 5l7 7-7 7', TICK = 'M5 12.500 10 17.500 19 7'

/** A photo filling its frame, or the high seat where there is none */
export function Pic({ src, sizes = '180px', className, ...rest }) {
  return src ? <img {...tmdbPosterProps(src, sizes)} alt="" decoding="async" loading="lazy" className={className} {...rest} />
    : <span className={`lg-blank ${className || ''}`}><Throne size={26} color={C.textDim} strokeWidth={1.3} /></span>
}
export const Face = ({ id, size }) => <Pic src={useHall().photo(id)} sizes={`${size}px`} className="lg-face" width={size} height={size} style={{ width: size }} />
export const Poster = ({ t, sizes = '92px' }) => <Pic src={t.p} sizes={sizes} className="lg-poster" />

// A round shield with the region's rune for a boss
const RUNES = { Korean: 'M45 30.500 35 40l10 9.500', Chinese: 'M39 29l-7 7 7 7M41 51l7-7-7-7', Japanese: 'M40 28.500v23M33.500 36.500l13 7', English: 'M32.500 51V30l7.500 7.500L47.500 30v21' }
const TWIST = Array.from({ length: 2 }, (_, o) => 'M' + Array.from({ length: 145 }, (_, i) => { const a = i / 144 * Math.PI * 2, r = 32.5 + Math.sin(a * 12 + o * Math.PI) * 2.6; return `${(40 + Math.cos(a) * r).toFixed(1)} ${(40 + Math.sin(a) * r).toFixed(1)}` }).join('L'))
const Medal = ({ rune }) => (
  <span className="lg-medal" aria-hidden="true">
    <svg viewBox="0 0 80 80"><circle className="is-rim" cx="40" cy="40" r="38" /><circle className="is-field" cx="40" cy="40" r="27" /><path className="is-quarter" d="M40 40V13A27 27 0 0 1 67 40ZM40 40V67A27 27 0 0 1 13 40Z" />{TWIST.map(d => <path key={d} className="is-cord" d={d} />)}<circle className="is-line" cx="40" cy="40" r="27" /><circle className="is-boss" cx="40" cy="40" r="19" /><path className="is-rune" d={rune} /></svg>
  </span>
)

/** Which of the eight lists: a region, and actresses or actors */
export function Switch({ value, onChange }) {
  const [region, who] = value.split('-')
  return (
    <div className="lg-switch">
      <div className="lg-regions" role="radiogroup" aria-label="Region" onKeyDown={radioKeys}>
        {REGIONS.map(r => <button key={r} type="button" role="radio" aria-checked={r === region} tabIndex={r === region ? 0 : -1} onClick={() => onChange(`${r}-${who}`)}><Medal rune={RUNES[r]} />{r}</button>)}
      </div>
      <div className="lg-who" role="radiogroup" aria-label="Actresses or actors" onKeyDown={radioKeys}>
        {WHO.map(([w, label]) => <button key={w} type="button" role="radio" aria-checked={w === who} tabIndex={w === who ? 0 : -1} onClick={() => onChange(`${region}-${w}`)}>{label}</button>)}
      </div>
    </div>
  )
}

/** A window over the page, carved like the boxes. */
export function Dlg({ title, close, children }) {
  const ref = useDialog(close), pressed = useRef(false) // a press that began inside doesn't close it
  return createPortal(
    <div className="lg lg-page ip lg-over" style={VARS} onPointerDown={e => { pressed.current = e.target === e.currentTarget }} onClick={e => { if (pressed.current && e.target === e.currentTarget) close() }}>
      <div className="lg-dlg" role="dialog" aria-modal="true" aria-label={title} tabIndex={-1} ref={ref}>
        <Filigree color={C.gold} size={15} opacity={0.62} inset={5} />
        <header><h2>{title}</h2><button type="button" className="lg-x" aria-label="Close" onClick={close}><Ico d={CROSS} /></button></header>
        <div className="lg-dlg-in">{children}</div>
      </div>
    </div>, document.body)
}

export const calm = () => (matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth')
