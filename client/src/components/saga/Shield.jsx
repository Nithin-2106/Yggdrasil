import { useState } from 'react'

const TURN = Math.PI * 2
const at = (a, r) => [200 + Math.cos(a) * r, 200 + Math.sin(a) * r]
const line = pts => `M${pts.map(p => p.map(v => v.toFixed(1)).join(' ')).join('L')}`

// Two cords plaited round the rim, passing over and under each other
const TWISTS = 20
const cord = (from, to, ph) => line(Array.from({ length: 13 }, (_, i) => {
  const u = from + (to - from) * i / 12
  return at(u / (TWISTS * 2) * TURN, 152 + Math.sin(u * Math.PI + ph + Math.PI / 2) * 6)
}))
const CORDS = Array.from({ length: TWISTS * 2 }, (_, j) => [0, 1].map(o => cord(j - .06, j + 1.06, ((j + o) & 1) * Math.PI))).flat()
const RIVETS = Array.from({ length: 24 }, (_, i) => at(i / 24 * TURN, 175))
const STUDS = Array.from({ length: 8 }, (_, i) => i * 45 + 22.5)
const PLANKS = [-100, -62, -24, 24, 62, 100].map(x => `M${200 + x} ${200 - Math.sqrt(168 * 168 - x * x)}V${200 + Math.sqrt(168 * 168 - x * x)}`)

/** A round shield over crossed axes, with a person's picture (or initial) as its boss. */
export default function Shield({ src, name = '' }) {
  const [broken, setBroken] = useState(null) // the link that didn't load
  return (
    <div className="sg-shield">
      <svg viewBox="0 0 400 400" aria-hidden="true">
        <defs>
          <linearGradient id="sh-steel" x1="0" x2="1"><stop offset="0" stopColor="#a5abb5" /><stop offset="1" stopColor="#3b404b" /></linearGradient>
          <radialGradient id="sh-round" cx=".36" cy=".3" r=".8"><stop offset="0" stopColor="#fff3d6" stopOpacity=".26" /><stop offset=".55" stopColor="#000" stopOpacity="0" /><stop offset="1" stopColor="#000" stopOpacity=".6" /></radialGradient>
          <linearGradient id="sh-rim" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#d9bf8a" /><stop offset=".5" stopColor="#6d5a3b" /><stop offset="1" stopColor="#a98f62" /></linearGradient>
        </defs>
        {[1, -1].map(d => (
          <g key={d} transform={`translate(200 200) scale(${d} 1) rotate(45)`}>
            <path d="M-7-232h14v464h-14z" fill="#5a4129" stroke="#c9a869" strokeWidth="1.2" />
            <path d="M7-214C34-216 54-232 62-252 82-214 82-176 62-138 52-156 34-170 7-172Z" fill="url(#sh-steel)" stroke="#e6d3a6" strokeWidth="1.4" />
            <path d="M-11-216h22v46h-22z" fill="#2b2d35" stroke="#c9a869" strokeWidth="1.2" />
          </g>
        ))}
        <circle cx="200" cy="200" r="186" fill="#0a0a0e" stroke="none" opacity=".55" />
        <circle cx="200" cy="200" r="168" fill="#5b2a20" stroke="none" />
        <path d="M200 200V32A168 168 0 0 1 368 200ZM200 200V368A168 168 0 0 1 32 200Z" fill="#1d3f4c" stroke="none" />
        {PLANKS.map(d => <path key={d} d={d} stroke="#07070b" strokeOpacity=".5" strokeWidth="2" />)}
        <circle cx="200" cy="200" r="152" stroke="#121117" strokeWidth="25" />
        {CORDS.map((d, i) => <g key={i}><path d={d} stroke="#121117" strokeWidth="8" strokeLinecap="butt" /><path d={d} stroke="#c4a56d" strokeWidth="3.6" /></g>)}
        <circle cx="200" cy="200" r="138" stroke="#c9a869" strokeWidth="2" />
        <circle cx="200" cy="200" r="175" stroke="url(#sh-rim)" strokeWidth="18" />
        <circle cx="200" cy="200" r="184" stroke="#f0dcb0" strokeOpacity=".7" strokeWidth="1.2" />
        {RIVETS.map(([x, y], i) => <circle key={i} cx={x} cy={y} r="3.6" fill="#f3deae" stroke="#2b2115" strokeWidth="1" />)}
        <circle cx="200" cy="200" r="184" fill="url(#sh-round)" stroke="none" />
        <circle cx="200" cy="200" r="106" fill="#14141a" stroke="url(#sh-rim)" strokeWidth="11" />
        {STUDS.map(a => <path key={a} d="M200 68l9 12-9 12-9-12z" transform={`rotate(${a} 200 200)`} fill="#d9bf8a" stroke="#2b2115" strokeWidth="1.4" />)}
      </svg>
      {src && src !== broken
        ? <img src={src} alt="" onError={() => setBroken(src)} />
        : <span aria-hidden="true">{(name[0] ?? '?').toUpperCase()}</span>}
    </div>
  )
}
