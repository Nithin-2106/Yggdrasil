// Someone's mark: their initial, cut in gold, inside Jörmungandr, the serpent
// that circles the world and bites its own tail. Large enough (`runes`), their
// name runs round it in runes.
import { useId } from 'react'
import '@fontsource/metamorphous/400.css'

// Latin letters in runes (elder futhark; o is the older English ᚩ)
const RUNE = {
  a: 'ᚨ', b: 'ᛒ', c: 'ᚲ', d: 'ᛞ', e: 'ᛖ', f: 'ᚠ', g: 'ᚷ', h: 'ᚺ', i: 'ᛁ', j: 'ᛃ', k: 'ᚲ', l: 'ᛚ', m: 'ᛗ', n: 'ᚾ', o: 'ᚩ',
  p: 'ᛈ', q: 'ᚲ', r: 'ᚱ', s: 'ᛊ', t: 'ᛏ', u: 'ᚢ', v: 'ᚹ', w: 'ᚹ', x: 'ᚲ', y: 'ᛃ', z: 'ᛊ',
}
/** A name in runes; anything without one is a dot between words. */
const inRunes = name => [...String(name).normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase()].map(ch => RUNE[ch] || '·').join('').replace(/·+/g, '·')

const pt = (a, r) => `${(50 + Math.cos(a) * r).toFixed(2)} ${(50 + Math.sin(a) * r).toFixed(2)}`
const rad = d => d * Math.PI / 180
// The body runs clockwise from behind the head (at the top) all the way round,
// thinning to a tail that ends in the jaws
const HEAD = -74, TAIL = 262, STEPS = 72, R = 41.5
const thick = t => (t < .72 ? 5 : 5 * (1 - (t - .72) / .28 * .78))
const along = i => { const t = i / STEPS; return [rad(HEAD + (TAIL - HEAD) * t), thick(t)] }
const BODY = `M${Array.from({ length: STEPS + 1 }, (_, i) => { const [a, w] = along(i); return pt(a, R + w) }).join('L')}L${Array.from({ length: STEPS + 1 }, (_, i) => { const [a, w] = along(STEPS - i); return pt(a, R - w) }).join('L')}Z`
// Scales: chevrons lying along the body
const SCALES = Array.from({ length: 34 }, (_, i) => {
  const t = (i + 1) / 36, a = rad(HEAD + (TAIL - HEAD) * t), w = thick(t) * .72
  return `M${pt(a - .035, R + w)}L${pt(a + .055, R)}L${pt(a - .035, R - w)}`
}).join('')
const TICKS = Array.from({ length: 24 }, (_, i) => `M${pt(rad(i * 15), 31.4)}L${pt(rad(i * 15), 33.2)}`).join('')

export default function Sigil({ name = '', runes = false, letter }) {
  const id = useId()
  const initial = letter || (name.trim()[0] ?? '?').toUpperCase()
  const words = runes ? inRunes(name) : ''
  // The name repeats until it fills the ring
  const ring = words && `${words} ᛫ `.repeat(Math.max(1, Math.round(21 / (words.length + 3))))
  return (
    <svg className="sigil" viewBox="0 0 100 100" aria-hidden="true">
      <defs>
        <radialGradient id={`${id}f`} cx=".42" cy=".32" r=".8"><stop offset="0" stopColor="#2f3a44" /><stop offset=".6" stopColor="#141b22" /><stop offset="1" stopColor="#090c10" /></radialGradient>
        <linearGradient id={`${id}g`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#fff1c4" /><stop offset=".5" stopColor="#dcae60" /><stop offset="1" stopColor="#9a6c2c" /></linearGradient>
        <linearGradient id={`${id}s`} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#e9d3a0" /><stop offset=".45" stopColor="#8d7142" /><stop offset="1" stopColor="#c5a263" /></linearGradient>
        {ring && <path id={`${id}r`} d="M50 80.500A30.500 30.500 0 1 1 50.010 80.500" />}
      </defs>
      <circle cx="50" cy="50" r="49" fill="#07090c" />
      <circle cx="50" cy="50" r="36" fill={`url(#${id}f)`} />
      {ring
        ? <text className="sigil-ring" fill="#cfae72" stroke="none" fontSize="6.4"><textPath href={`#${id}r`} textLength="186" lengthAdjust="spacing">{ring}</textPath></text>
        : <path d={TICKS} stroke="#c9a869" strokeOpacity=".55" strokeWidth="1" />}
      <path d={BODY} fill={`url(#${id}s)`} stroke="#1a1208" strokeWidth=".9" strokeLinejoin="round" />
      <path d={SCALES} fill="none" stroke="#2b1d0c" strokeOpacity=".62" strokeWidth="1" />
      {/* The head, jaws closed on the tail */}
      <g stroke="#1a1208" strokeWidth=".9" strokeLinejoin="round">
        <path d="M65 5.500C58 0 47 -1 38.500 4.500L31.500 10.500L39 10.800L35.500 14L44 14.200C50 15.800 57 16.500 62.500 14.500Z" fill={`url(#${id}g)`} />
        <path d="M57 3.500C62 -2.500 68 -3.500 73 -1C68 0 65 2.500 63.500 6.500Z" fill={`url(#${id}g)`} />
        <circle cx="49" cy="6.700" r="1.500" fill="#1a0d06" stroke="#fff3cf" strokeWidth=".7" />
      </g>
      <text className="sigil-letter" x="50" y={ring ? 63.5 : 66.5} textAnchor="middle" fontSize={ring ? 38 : 46} fill={`url(#${id}g)`} stroke="#0b0703" strokeWidth="2.600" paintOrder="stroke">{initial}</text>
    </svg>
  )
}
