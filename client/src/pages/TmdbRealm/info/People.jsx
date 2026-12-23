// Cast cards and the "Created by" / "Directed by" line
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { personPath } from '../tmdb'
import { IMG_BASE } from './infoData'
import { useRealm } from '../realmContext'
import { FONT } from '../fonts'

// ── Portrait card (cast) ──────────────────────────────────────────────────────
function PortraitCard({ image, name, sub, italicSub }) {
  const { C, Filigree } = useRealm()
  const { placeholder } = useRealm().styles
  const [hov, setHov] = useState(false)
  return (
    <div onMouseEnter={() => setHov(true)} onMouseLeave={() => setHov(false)}
      style={{ minWidth: 0, transform: hov ? 'translateY(-5px)' : 'none', transition: 'transform .4s cubic-bezier(.16,1,.3,1)' }}
    >
      <div style={{ aspectRatio: '3 / 4', background: C.surface, borderRadius: 12, border: `1px solid ${hov ? C.primary + '88' : 'rgba(255,255,255,0.06)'}`, overflow: 'hidden', position: 'relative', transition: 'border-color .25s, box-shadow .25s', boxShadow: hov ? `0 14px 34px rgba(0,0,0,0.6), 0 0 20px ${C.primary}22` : '0 6px 16px rgba(0,0,0,0.35)' }}>
        {image ? <img src={image} alt="" loading="lazy" style={{ width: '100%', height: '100%', objectFit: 'cover' }} /> : placeholder(26)}
        <div style={{ opacity: hov ? 1 : 0, transition: 'opacity .25s' }}><Filigree color={C.primary} size={9} opacity={0.9} /></div>
      </div>
      <div style={{ marginTop: 8, fontSize: 12, fontWeight: 600, color: hov ? C.text : C.textMuted, transition: 'color .2s', lineHeight: 1.3, overflow: 'hidden', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical' }}>
        {name}
      </div>
      {sub && (
        <div style={{ fontSize: italicSub ? 13 : 10, color: C.textDim, marginTop: 3, lineHeight: 1.3, overflow: 'hidden', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', fontStyle: italicSub ? 'italic' : 'normal', fontFamily: italicSub ? FONT.story : FONT.display, letterSpacing: italicSub ? 0 : '0.05em' }}>
          {sub}
        </div>
      )}
    </div>
  )
}

// TMDB cast: the actor's portrait, with the role they play underneath. The
// card links to the actor's page (their whole filmography).
export function CastCard({ person }) {
  const { nav } = useRealm()
  const card = (
    <PortraitCard
      image={person.profile_path ? `${IMG_BASE}/w185${person.profile_path}` : null}
      name={person.name}
      sub={person.character} italicSub
    />
  )
  if (person.id == null) return card
  return (
    <Link
      to={personPath(person.id)}
      state={nav}
      aria-label={person.character ? `${person.name} as ${person.character}` : person.name}
      style={{ display: 'block', color: 'inherit', textDecoration: 'none', borderRadius: 12, minWidth: 0 }}
    >
      {card}
    </Link>
  )
}

// "Created by" (series) / "Directed by" (films), each name a link to that
// person's page
export function MakersLine({ label, people, isCompact }) {
  const { C, nav } = useRealm()
  if (!people.length) return null
  return (
    <div style={{ fontSize: 13, color: C.textDim, display: 'flex', alignItems: 'baseline', flexWrap: 'wrap', gap: '4px 8px', justifyContent: isCompact ? 'center' : 'flex-start', maxWidth: '100%' }}>
      <span style={{ fontFamily: FONT.display, fontSize: 10, letterSpacing: '0.2em', textTransform: 'uppercase', color: C.textMuted }}>{label}</span>
      {people.map((p, i) => (
        <span key={p.id} style={{ display: 'inline-flex', alignItems: 'baseline', gap: 8 }}>
          {i > 0 && <span aria-hidden="true" style={{ color: C.textDim }}>·</span>}
          <Link to={personPath(p.id)} state={nav} style={{ color: C.primary, textDecoration: 'none', borderBottom: `1px solid ${C.primary}44`, overflowWrap: 'anywhere', display: 'inline-flex', alignItems: 'center', minHeight: isCompact ? 44 : 'auto' }}>
            {p.name}
          </Link>
        </span>
      ))}
    </div>
  )
}
