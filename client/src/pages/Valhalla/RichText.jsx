// AniList's character and staff descriptions are a little markdown mixed
// with a little HTML: __bold__, _italic_, [links](…), <br> and ~!spoilers!~.
// This turns them into React text (never innerHTML): tags are dropped,
// links to AniList characters, people and manga become links inside
// Valhalla, any other link keeps only its text, and each spoiler stays
// hidden behind a button until it is tapped.
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { C, FONT } from './theme'
import { toPlain, anilistRoute, segments } from './richTextUtil'

const linkStyle = { color: C.gold, textDecoration: 'underline', textDecorationColor: `${C.gold}66`, textUnderlineOffset: 3 }

// Links, then bold, then italics, each turned into elements
function inline(text, keyBase) {
  const out = []
  const linkRe = /\[([^\]\n]+)\]\(([^)\s]+)\)/g
  let last = 0
  let m
  let n = 0
  while ((m = linkRe.exec(text))) {
    if (m.index > last) out.push(...emphasis(text.slice(last, m.index), `${keyBase}-t${n}`))
    const to = anilistRoute(m[2])
    out.push(to
      ? <Link key={`${keyBase}-l${n}`} to={to} style={linkStyle}>{m[1]}</Link>
      : <span key={`${keyBase}-l${n}`}>{m[1]}</span>)
    last = m.index + m[0].length
    n++
  }
  if (last < text.length) out.push(...emphasis(text.slice(last), `${keyBase}-t${n}`))
  return out
}

function emphasis(text, keyBase) {
  const out = []
  const re = /(\*\*|__)(?=\S)([\s\S]*?\S)\1|(^|[\s(])([*_])(?=\S)([^*_\n]*?\S)\4(?=[\s).,!?:;]|$)/g
  let last = 0
  let m
  let n = 0
  while ((m = re.exec(text))) {
    if (m[1]) {
      if (m.index > last) out.push(text.slice(last, m.index))
      out.push(<strong key={`${keyBase}-b${n}`} style={{ color: C.text, fontWeight: 700 }}>{m[2]}</strong>)
    } else {
      const start = m.index + m[3].length
      if (start > last) out.push(text.slice(last, start))
      out.push(<em key={`${keyBase}-i${n}`}>{m[5]}</em>)
    }
    last = m.index + m[0].length
    n++
  }
  if (last < text.length) out.push(text.slice(last))
  return out
}

function Spoiler({ children }) {
  const [open, setOpen] = useState(false)
  if (open) {
    return (
      <span style={{ background: C.redSoft, borderRadius: 4, padding: '0 2px', boxDecorationBreak: 'clone', WebkitBoxDecorationBreak: 'clone' }}>
        <span className="val-sr">Spoiler: </span>{children}
      </span>
    )
  }
  return (
    <button
      type="button"
      className="val-x-spoiler"
      onClick={() => setOpen(true)}
      aria-label="Spoiler hidden. Show it"
      style={{
        display: 'inline-flex', alignItems: 'center', gap: 6, verticalAlign: 'baseline',
        fontFamily: FONT.display, fontSize: 'max(10px, var(--fs-min))', fontWeight: 700, letterSpacing: 'min(0.16em, var(--ls-max))', textTransform: 'uppercase',
        color: C.red, background: C.redSoft, border: `1px dashed ${C.red}66`, borderRadius: 999,
        padding: '3px 12px', margin: '2px 0', cursor: 'pointer',
      }}
    >
      <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M3 3l18 18M10.6 10.6a2 2 0 0 0 2.8 2.8M9.9 5.1A9.8 9.8 0 0 1 12 5c5 0 9 5 10 7a14 14 0 0 1-3.2 3.9M6.1 6.1A14.6 14.6 0 0 0 2 12c1 2 5 7 10 7a9.6 9.6 0 0 0 4-.9" />
      </svg>
      Spoiler · tap to show
    </button>
  )
}

const CLAMP_AT = 900

/**
 * The description as safe text. Long ones are clamped with "Read more".
 */
export default function RichText({ text: raw }) {
  const [open, setOpen] = useState(false)
  const text = toPlain(raw)
  if (!text) return null
  const long = text.length > CLAMP_AT
  const parts = segments(text)
  return (
    <div>
      <div style={{
        fontSize: 15.5, color: C.textMuted, lineHeight: 1.85, whiteSpace: 'pre-line', overflowWrap: 'anywhere', maxWidth: '78ch',
        ...(long && !open ? { maxHeight: '15em', overflow: 'hidden', WebkitMaskImage: 'linear-gradient(180deg, #000 70%, transparent)', maskImage: 'linear-gradient(180deg, #000 70%, transparent)' } : {}),
      }}>
        {parts.map((p, i) => (p.spoiler
          ? <Spoiler key={i}>{inline(p.text, `s${i}`)}</Spoiler>
          : <span key={i}>{inline(p.text, `p${i}`)}</span>))}
      </div>
      {long && (
        <button
          type="button"
          onClick={() => setOpen(o => !o)}
          aria-expanded={open}
          className="val-x-textbtn"
          style={{ marginTop: 10, fontFamily: FONT.display, fontSize: 'max(10.5px, var(--fs-min))', fontWeight: 600, letterSpacing: 'min(0.2em, var(--ls-max))', color: C.gold, background: 'none', border: 'none', cursor: 'pointer', padding: '6px 0' }}
        >
          {open ? 'SHOW LESS' : 'READ MORE'}
        </button>
      )}
    </div>
  )
}
