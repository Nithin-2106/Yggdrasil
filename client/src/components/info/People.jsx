// Characters, cast and staff: the first dozen, the rest on request
import { useState } from 'react'
import { Link } from 'react-router-dom'

const FIRST = 12

export function Person({ p, look: { C, Emblem } }) {
  const tag = p.tag || (p.main && 'Main')
  const Top = p.to ? Link : 'div', Sub = p.subTo ? Link : 'span'
  return (
    <li className="nf-person">
      <Top {...(p.to ? { to: p.to, 'aria-label': p.main ? `${p.name}, main character` : p.tag ? `${p.name}, ${p.tag.toLowerCase()}` : p.name } : {})}>
        <span className="nf-face">
          {p.image ? <img src={p.image} alt="" loading="lazy" decoding="async" /> : <span className="nf-nocover"><Emblem size={26} color={C.textDim} strokeWidth={1.2} /></span>}
          {tag && <em>{tag}</em>}
        </span>
        <b>{p.name}</b>
      </Top>
      {p.sub && <Sub className="nf-sub" {...(p.subTo ? { to: p.subTo, 'aria-label': p.subLabel } : {})}>{p.sub}</Sub>}
    </li>
  )
}

export default function People({ items, what, look }) {
  const [all, setAll] = useState(false)
  return (
    <>
      <ul className="nf-people">{(all ? items : items.slice(0, FIRST)).map(p => <Person key={p.key} p={p} look={look} />)}</ul>
      {items.length > FIRST && <button type="button" className="cv-btn nf-all" aria-expanded={all} onClick={() => setAll(a => !a)}>{all ? 'Show fewer' : `Show all ${items.length} ${what}`}</button>}
    </>
  )
}
