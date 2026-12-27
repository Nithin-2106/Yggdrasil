// One face and name on a character's or person's page
import { Link } from 'react-router-dom'

export default function Person({ p, look: { C, Emblem } }) {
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
