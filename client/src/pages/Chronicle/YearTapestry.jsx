// One year as a tapestry hung from a carved beam: a column for each week
// (Monday on top) and a stitch for each day you logged something. A bigger
// stitch is a busier day; its colours are the realms, one inside another when
// there were several. Point, drag or use the arrow keys to read a day.
import { useMemo, useState } from 'react'
import { REALM_KEYS, REALM_META } from '../../components/featureTheme'
import { Cover } from '../../components/SagaShell'
import { DRAGON } from '../../components/saga/ornament'
import { fullDate } from '../../utils/display'
import { amountText } from './chronicleModel'

const CELL = 20
const SIDE = 44 // cloth on each side of the days
const TOP = 176 // the beam, the border and the row of figures
const STRIP = CELL * 7 + 44 // one band of weeks with its months above
const FOOT = 82 // the lower border and the fringe

const THREAD = { gold: '#dcb06a', cream: '#ecdcbc', teal: '#5f9c95', rust: '#c4603a' }
const gem = (x, y, r) => `M${x} ${y - r}l${r} ${r}-${r} ${r}-${r}-${r}z`

// Figures woven over the days, each about 100 wide and standing on y = 0
const Ship = () => (
  <>
    <path d="M-34-62H34L38-24H-38z" fill={THREAD.cream} /><path d="M-22-62h11l-1 38h-13zM11-62h11l3 38H12z" fill={THREAD.rust} />
    <path d="M0-72V-10" stroke={THREAD.gold} strokeWidth="3" /><path d="M0-72l16 5-16 6z" fill={THREAD.teal} />
    <path d="M-54-26C-66-34-60-50-49-46c-6 1-7 8-1 13C-40-14-20-11 0-11s40-3 50-22c6-5 5-12-1-13 11-4 17 12 5 20C44-3 24 0 0 0S-44-3-54-26z" fill={THREAD.gold} />
    {[-28, -14, 0, 14, 28].map((x, i) => <circle key={x} cx={x} cy="-10" r="5" fill={i % 2 ? THREAD.teal : THREAD.rust} stroke="#3a1714" strokeWidth="1.4" />)}
  </>
)
const Pine = () => (
  <>
    <path d="M-4-14h8V0h-8z" fill={THREAD.gold} />
    <path d="M0-74 13-52H-13zM0-60 19-32H-19zM0-42 25-10H-25z" fill={THREAD.teal} />
  </>
)

export default function YearTapestry({ year, days, onOpenDay, compact }) {
  const n = days.length
  // Days still to come are left bare and can't be chosen
  const end = useMemo(() => { const i = days.findIndex(d => d.ahead); return i < 0 ? n - 1 : Math.max(0, i - 1) }, [days, n])
  const first = (days[0].date.getDay() + 6) % 7 // weekday of the first stitch
  const weeks = Math.ceil((n + first) / 7)
  const strips = compact ? 3 : 1
  const cols = Math.ceil(weeks / strips)
  const wide = cols * CELL + SIDE * 2
  const high = TOP + strips * STRIP + FOOT
  const latest = useMemo(() => { const i = days.map(d => d.events > 0).lastIndexOf(true); return i < 0 ? end : Math.min(i, end) }, [days, end])
  const [pinned, setPinned] = useState(null)
  const [hover, setHover] = useState(null)
  const at = hover ?? pinned ?? latest
  const day = days[at]

  const spot = i => {
    const week = Math.floor((i + first) / 7)
    return [SIDE + (week % cols) * CELL + CELL / 2, TOP + Math.floor(week / cols) * STRIP + 32 + ((i + first) % 7) * CELL + CELL / 2]
  }

  const woven = useMemo(() => {
    // The scale tops out at a very busy day, so one binge doesn't flatten the year
    const busy = days.map(d => d.units).filter(Boolean).sort((a, b) => a - b)
    const top = busy[Math.floor(busy.length * 0.97)] || 1
    const paths = { rest: '', quiet: '', ahead: '' }
    const stitches = []
    days.forEach((d, i) => {
      const [x, y] = spot(i)
      if (d.ahead) { paths.ahead += gem(x, y, 1.6); return }
      if (!d.events) { paths.rest += gem(x, y, 2); return }
      if (!d.units) { paths.quiet += gem(x, y, 4.5); return }
      const size = 6 + Math.sqrt(Math.min(1, d.units / top)) * 5
      // The most watched realm outside, the others inside it by their share
      let share = 1
      for (const k of REALM_KEYS.filter(r => d[r]).sort((a, b) => d[b] - d[a])) {
        stitches.push(<path key={`${i}${k}`} d={gem(x, y, size * Math.sqrt(share))} fill={REALM_META[k].accent} />)
        share -= d[k] / d.units
      }
    })
    const months = days.flatMap((d, i) => (d.date.getDate() === 1 ? [{ i, at: spot(i), label: d.date.toLocaleDateString(undefined, { month: 'short' }) }] : []))
    return { paths, stitches, months }
  }, [days, cols]) // eslint-disable-line react-hooks/exhaustive-deps

  const dayAt = e => {
    const box = e.currentTarget.getBoundingClientRect()
    const col = Math.floor(((e.clientX - box.left) / box.width * wide - SIDE) / CELL)
    const y = (e.clientY - box.top) / box.height * high - TOP
    const strip = Math.floor(y / STRIP)
    const row = Math.floor((y - strip * STRIP - 32) / CELL)
    if (col < 0 || col >= cols || strip < 0 || strip >= strips || row < 0 || row > 6) return null
    const i = (strip * cols + col) * 7 + row - first
    return i >= 0 && i <= end ? i : null
  }
  const onKeyDown = e => {
    const step = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1, PageUp: 30, PageDown: -30 }[e.key]
    if (e.key === 'Enter' && day.events) { onOpenDay(day.key); return }
    if (!step && e.key !== 'Home' && e.key !== 'End') return
    e.preventDefault()
    setHover(null)
    setPinned(e.key === 'Home' ? 0 : e.key === 'End' ? end : Math.max(0, Math.min(end, at + step)))
  }

  const amount = amountText(day)
  const said = amount || (day.events ? `${day.events} ${day.events === 1 ? 'change' : 'changes'} to your lists` : 'Nothing logged')
  const [hx, hy] = spot(at)
  // Drawn once: while you point at days, only the marker and the caption change
  const [cloth, beam] = useMemo(() => {
    const foot = high - FOOT
    const figures = Math.max(3, Math.round((wide - SIDE) / 132) | 1)
    const border = y => Array.from({ length: Math.round((wide - 60) / 18) }, (_, i, all = Math.round((wide - 60) / 18)) => gem(30 + (i + .5) * ((wide - 60) / all), y, 7)).join('')
    return [(
      <>
        <defs>
          <linearGradient id="ch-dye" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#5a221d" /><stop offset=".5" stopColor="#47191a" /><stop offset="1" stopColor="#381416" /></linearGradient>
          <linearGradient id="ch-fold" x1="0" x2="1">{[[0, .4], [.04, 0], [.13, .16], [.2, 0], [.36, .13], [.44, 0], [.61, .15], [.7, 0], [.85, .16], [.94, 0], [1, .42]].map(([o, a]) => <stop key={o} offset={o} stopColor="#000" stopOpacity={a} />)}</linearGradient>
          <pattern id="ch-weave" width="4" height="4" patternUnits="userSpaceOnUse"><path d="M0 1h2M2 3h2" stroke="#ffe3c0" strokeOpacity=".13" strokeWidth="1" strokeLinecap="butt" /><path d="M0 3h2M2 1h2" stroke="#000" strokeOpacity=".2" strokeWidth="1" strokeLinecap="butt" /></pattern>
          <linearGradient id="ch-beam" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#7d6242" /><stop offset=".4" stopColor="#4c3826" /><stop offset="1" stopColor="#1f1510" /></linearGradient>
        </defs>
        <g className="ch-cloth">
          {/* the fringe, the cloth and its borders */}
          <path className="ch-fringe" d={Array.from({ length: Math.floor((wide - 44) / 7) }, (_, i) => `M${24 + i * 7} ${high - 26}v${17 + (i % 3) * 3}`).join('')} />
          <path d={`M20 34H${wide - 20}V${high - 24}H20z`} fill="url(#ch-dye)" stroke="none" />
          <g fill="none" stroke={THREAD.gold} strokeWidth="1.6"><path d={`M28 44H${wide - 28}V${high - 32}H28zM28 72H${wide - 28}M28 ${TOP - 6}H${wide - 28}M28 ${foot + 18}H${wide - 28}`} /></g>
          <g stroke="none"><path d={border(58)} fill={THREAD.cream} fillOpacity=".85" /><path d={border(foot + 34)} fill={THREAD.cream} fillOpacity=".85" /></g>
          <g stroke="none">
            {Array.from({ length: figures }, (_, i) => <g key={i} transform={`translate(${(SIDE + (wide - SIDE * 2) * (i + .5) / figures).toFixed(1)} ${TOP - 16}) scale(${i % 2 ? .98 : 1})`}>{i % 2 ? <Pine /> : <Ship />}</g>)}
          </g>
          <g stroke="none">
            <path d={woven.paths.ahead} fill="#c98a6a" fillOpacity=".22" />
            <path d={woven.paths.rest} fill="#c98a6a" fillOpacity=".5" />
            <path d={woven.paths.quiet} fill={THREAD.cream} />
            {woven.stitches}
          </g>
          {woven.months.map(m => <text key={m.i} x={Math.min(m.at[0] - 8, wide - SIDE - 30)} y={TOP + Math.floor((m.at[1] - TOP) / STRIP) * STRIP + 21}>{m.label}</text>)}
          <path d={`M20 34H${wide - 20}V${high - 24}H20z`} fill="url(#ch-weave)" stroke="none" />
          <path d={`M20 34H${wide - 20}V${high - 24}H20z`} fill="url(#ch-fold)" stroke="none" />
        </g>
      </>
    ), (
      <>
        {/* the beam it hangs from */}
        {Array.from({ length: cols > 30 ? 15 : 7 }, (_, i, all = cols > 30 ? 15 : 7) => <path key={i} d={`M${30 + i * (wide - 60) / (all - 1)} 14v26`} stroke="#cda86a" strokeWidth="7" strokeLinecap="butt" />)}
        <path d={`M8 6H${wide - 8}V28H8z`} fill="url(#ch-beam)" stroke="#c9a869" strokeOpacity=".7" strokeWidth="1.2" />
        {[[1, wide - 16], [-1, 16]].map(([d, x]) => <path key={d} d={DRAGON} transform={`translate(${x} 34) scale(${d * .74} .74)`} fill="#8b6f49" stroke="#e8cf9a" strokeWidth="1.4" />)}
      </>
    )]
  }, [woven, wide, high, cols])
  return (
    <div className={`ch-loom${strips > 1 ? ' is-tall' : ''}`}>
      <div className="ch-rack">
      <svg
        viewBox={`0 0 ${wide} ${high}`} role="slider" tabIndex={0} aria-label={`${year}, day by day`}
        aria-valuemin={1} aria-valuemax={end + 1} aria-valuenow={at + 1} aria-valuetext={`${fullDate(day.date)}: ${said}`}
        onKeyDown={onKeyDown}
        onPointerMove={e => setHover(dayAt(e))}
        onPointerLeave={e => { if (e.pointerType === 'mouse') setHover(null) }}
        onClick={e => { const i = dayAt(e); if (i != null) setPinned(i) }}
      >
        {cloth}
        {beam}
      </svg>
      {/* apart, so moving it never redraws the cloth */}
      <svg className="ch-mark" viewBox={`0 0 ${wide} ${high}`} aria-hidden="true"><path d={gem(hx, hy, 14)} /></svg>
      </div>
      <div className="ch-day">
        {day.titles.length > 0 && (
          <span className="ch-day-covers" aria-hidden="true">{day.titles.slice(0, 3).map(t => <Cover key={t.entryId} src={t.coverImage} realm={t.realm} />)}</span>
        )}
        <p><strong>{day.date.toLocaleDateString(undefined, { day: 'numeric', month: 'long' })}</strong><span>{said}</span></p>
        <button type="button" className={`sg-btn${day.events ? '' : ' is-off'}`} onClick={() => onOpenDay(day.key)}>Open this day</button>
      </div>
      <p className="ch-key">Every stitch is a day. The bigger it is, the more you watched and read.</p>
    </div>
  )
}
