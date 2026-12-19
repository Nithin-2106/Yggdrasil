// client/src/pages/Alfheim/info/cards.jsx
// Character, staff and related-title cards
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { getCardCover } from '../../../utils/anilistAnimeSearch'
import { anilistPosterProps } from '../../../utils/display'
import { C, FONT } from '../theme'
import { Filigree } from '../ornaments'
import { linkReset, characterTo, personTo } from '../infoLink'
import { relationTo } from './infoUtil'
import { Placeholder } from './ui'

// ── Portrait card (characters and staff) ──────────────────────────────────────
// The portrait and name link to the character's / person's page; the line
// under it (a voice actor) can link to that person too
export function PortraitCard({ image, name, sub, subColor, badge, accent = C.primary, italicSub, to, subTo, subLabel }) {
  const [hov, setHov] = useState(false)
  const Top = to ? Link : 'div'
  const Sub = subTo ? Link : 'div'
  return (
    <div onMouseEnter={() => setHov(true)} onMouseLeave={() => setHov(false)}
      style={{ minWidth: 0, transform: hov ? 'translateY(-5px)' : 'none', transition: 'transform .4s cubic-bezier(.16,1,.3,1)' }}
    >
      <Top {...(to ? { to, 'aria-label': [name, badge === 'MAIN' ? 'main character' : null].filter(Boolean).join(', ') } : {})} style={{ ...linkReset, display: 'block', borderRadius: 12 }}>
      <div style={{ aspectRatio: '3 / 4', background: C.surface, borderRadius: 12, border: `1px solid ${hov ? accent + '88' : 'rgba(255,255,255,0.06)'}`, overflow: 'hidden', position: 'relative', transition: 'border-color .25s, box-shadow .25s', boxShadow: hov ? `0 14px 34px rgba(0,0,0,0.6), 0 0 20px ${accent}22` : '0 6px 16px rgba(0,0,0,0.35)' }}>
        {image ? <img src={image} alt="" loading="lazy" style={{ width: '100%', height: '100%', objectFit: 'cover' }} /> : <Placeholder size={26} />}
        {badge && (
          <div style={{ position: 'absolute', bottom: 7, left: 7, padding: '2px 8px', borderRadius: 999, background: C.veil, border: `1px solid ${accent}66`, fontSize: 8.5, color: accent, fontFamily: FONT.display, fontWeight: 600, letterSpacing: '0.12em' }}>{badge}</div>
        )}
        <div style={{ opacity: hov ? 1 : 0, transition: 'opacity .25s' }}><Filigree color={accent} size={9} opacity={0.9} /></div>
      </div>
      <div style={{ marginTop: 8, fontSize: 12, fontWeight: 600, color: hov ? C.text : C.textMuted, transition: 'color .2s', lineHeight: 1.3, overflow: 'hidden', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical' }}>
        {name}
      </div>
      </Top>
      {sub && (
        <Sub {...(subTo ? { to: subTo, 'aria-label': subLabel || sub } : {})} style={{ ...linkReset, fontSize: italicSub ? 13 : 10, color: subTo ? C.primary : (subColor || C.textDim), marginTop: 3, minHeight: subTo ? 24 : undefined, lineHeight: 1.3, overflow: 'hidden', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', fontStyle: italicSub ? 'italic' : 'normal', fontFamily: italicSub ? FONT.story : FONT.display, letterSpacing: italicSub ? 0 : '0.05em' }}>
          {sub}
        </Sub>
      )}
    </div>
  )
}

export function CharacterCard({ edge, vaId }) {
  const char = edge.node
  const va   = (edge.voiceActors || [])[0] || null
  return (
    <PortraitCard
      image={char?.image?.large} name={char?.name?.full}
      sub={va?.name?.full} italicSub
      badge={edge.role === 'MAIN' ? 'MAIN' : null}
      accent={C.primary}
      to={char?.id ? characterTo(char.id) : undefined}
      subTo={vaId ? personTo(vaId) : undefined}
      subLabel={va?.name?.full ? `Voice actor: ${va.name.full}` : undefined}
    />
  )
}

export function StaffCard({ edge }) {
  const person = edge.node
  return <PortraitCard image={person?.image?.large} name={person?.name?.full} sub={edge.role} subColor={C.gold} accent={C.gold} to={person?.id ? personTo(person.id) : undefined} />
}

// ── Relation card ─────────────────────────────────────────────────────────────
// ANIME relations open in Alfheim; MANGA relations in Valhalla's Info page (relationTo)
export function RelationCard({ edge }) {
  const [hov, setHov] = useState(false)
  const rel      = edge.node
  const relType  = edge.relationType
  const cover    = getCardCover(rel)
  const relColor = {
    PREQUEL: C.primary, SEQUEL: C.aurora, ADAPTATION: C.gold,
    SIDE_STORY: C.silver, SPIN_OFF: C.silver, ALTERNATIVE: C.silver, SOURCE: C.crystal,
  }[relType] || C.textMuted
  const to       = relationTo(rel)
  const canOpen  = !!to
  const relTitle = rel.title?.english || rel.title?.romaji
  // A real link when the title can be opened; otherwise a plain card
  const Wrap     = canOpen ? Link : 'div'

  return (
    <Wrap onMouseEnter={() => setHov(true)} onMouseLeave={() => setHov(false)}
      {...(canOpen ? { to, 'aria-label': `${relType?.replace(/_/g, ' ').toLowerCase()}: ${relTitle}` } : {})}
      style={{ ...linkReset, display: 'block', width: 122, flexShrink: 0, borderRadius: 12, transform: hov ? 'translateY(-5px)' : 'none', transition: 'transform .4s cubic-bezier(.16,1,.3,1)', cursor: canOpen ? 'pointer' : 'default' }}
    >
      <div style={{ width: 122, height: 172, background: C.surface, borderRadius: 12, border: `1px solid ${hov ? relColor + '99' : 'rgba(255,255,255,0.06)'}`, overflow: 'hidden', position: 'relative', transition: 'border-color .25s' }}>
        {cover ? <img {...anilistPosterProps(rel.coverImage, '122px')} alt="" loading="lazy" style={{ width: '100%', height: '100%', objectFit: 'cover' }} /> : <Placeholder size={24} />}
        <div style={{ position: 'absolute', top: 7, left: 7, padding: '2px 8px', borderRadius: 999, background: C.veil, border: `1px solid ${relColor}66`, fontSize: 8.5, color: relColor, fontFamily: FONT.display, fontWeight: 600, letterSpacing: '0.08em' }}>
          {relType?.replace(/_/g, ' ')}
        </div>
        <div style={{ opacity: hov ? 1 : 0, transition: 'opacity .25s' }}><Filigree color={relColor} size={9} opacity={0.9} /></div>
      </div>
      <div style={{ marginTop: 8, fontSize: 12, fontWeight: 600, color: hov ? C.text : C.textMuted, transition: 'color .2s', lineHeight: 1.3, overflow: 'hidden', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical' }}>
        {relTitle}
      </div>
      <div style={{ fontSize: 9.5, color: C.textDim, marginTop: 3, letterSpacing: '0.06em', fontFamily: FONT.display }}>
        {rel.format?.replace(/_/g, ' ')} · {rel.type}
      </div>
    </Wrap>
  )
}
