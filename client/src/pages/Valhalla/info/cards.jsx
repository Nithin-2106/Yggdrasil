// client/src/pages/Valhalla/info/cards.jsx
// Character, staff and related-title cards, and the saved reading platforms.
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { C, FONT } from '../theme'
import { Filigree } from '../ornaments'
import { safeHttpUrl } from '../links'
import { relationPath } from './infoUtils'
import { placeholder } from './styleBits'

// ── Portrait card (characters and staff) ──────────────────────────────────────
function PortraitCard({ image, name, sub, subColor, badge, accent = C.primary, italicSub, to }) {
  const [hov, setHov] = useState(false)
  // With a page of their own (character or person), the card is a real link
  const Shell = to ? Link : 'div'
  return (
    <Shell onMouseEnter={() => setHov(true)} onMouseLeave={() => setHov(false)}
      {...(to ? { to, className: 'val-card', onFocus: () => setHov(true), onBlur: () => setHov(false) } : {})}
      style={{ display: 'block', color: 'inherit', textDecoration: 'none', borderRadius: 12, minWidth: 0, transform: hov ? 'translateY(-5px)' : 'none', transition: 'transform .4s cubic-bezier(.16,1,.3,1)' }}
    >
      <div style={{ aspectRatio: '3 / 4', background: C.surface, borderRadius: 12, border: `1px solid ${hov ? accent + '88' : 'rgba(255,255,255,0.06)'}`, overflow: 'hidden', position: 'relative', transition: 'border-color .25s, box-shadow .25s', boxShadow: hov ? `0 14px 34px rgba(0,0,0,0.6), 0 0 20px ${accent}22` : '0 6px 16px rgba(0,0,0,0.35)' }}>
        {image ? <img src={image} alt="" loading="lazy" style={{ width: '100%', height: '100%', objectFit: 'cover' }} /> : placeholder(26)}
        {badge && (
          <div style={{ position: 'absolute', bottom: 7, left: 7, padding: '2px 8px', borderRadius: 999, background: C.veil, border: `1px solid ${accent}66`, fontSize: 8.5, color: accent, fontFamily: FONT.display, fontWeight: 600, letterSpacing: '0.12em' }}>{badge}</div>
        )}
        <div style={{ opacity: hov ? 1 : 0, transition: 'opacity .25s' }}><Filigree color={accent} size={9} opacity={0.9} /></div>
      </div>
      <div style={{ marginTop: 8, fontSize: 12, fontWeight: 600, color: hov ? C.text : C.textMuted, transition: 'color .2s', lineHeight: 1.3, overflow: 'hidden', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical' }}>
        {name}
      </div>
      {sub && (
        <div style={{ fontSize: italicSub ? 13 : 10, color: subColor || C.textDim, marginTop: 3, lineHeight: 1.3, overflow: 'hidden', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', fontStyle: italicSub ? 'italic' : 'normal', fontFamily: italicSub ? FONT.story : FONT.display, letterSpacing: italicSub ? 0 : '0.05em' }}>
          {sub}
        </div>
      )}
    </Shell>
  )
}

// Manga characters have no voice actors: the native name sits underneath
export function CharacterCard({ edge }) {
  const char = edge.node
  return (
    <PortraitCard
      image={char?.image?.large} name={char?.name?.full || char?.name?.native || 'Unknown'}
      sub={char?.name?.full ? char?.name?.native : null}
      badge={edge.role === 'MAIN' ? 'MAIN' : null}
      accent={C.primary}
      to={char?.id ? `/valhalla?page=Character&id=${char.id}` : null}
    />
  )
}

export function StaffCard({ edge }) {
  const person = edge.node
  return <PortraitCard image={person?.image?.large} name={person?.name?.full || 'Unknown'} sub={edge.role} subColor={C.gold} accent={C.gold} to={person?.id ? `/valhalla?page=Person&id=${person.id}` : null} />
}

export function RelationCard({ edge }) {
  const [hov, setHov] = useState(false)
  const rel      = edge.node
  const relType  = edge.relationType
  const cover    = rel.coverImage?.large
  const relColor = {
    PREQUEL: C.primary, SEQUEL: C.aurora, ADAPTATION: C.gold,
    SIDE_STORY: C.silver, SPIN_OFF: C.silver, ALTERNATIVE: C.silver, SOURCE: C.crystal,
  }[relType] || C.textMuted
  const to = relationPath(rel)
  const relTitle = rel.title?.english || rel.title?.romaji
  const Shell = to ? Link : 'div'

  return (
    <Shell onMouseEnter={() => setHov(true)} onMouseLeave={() => setHov(false)}
      {...(to ? { to, className: 'val-card', 'aria-label': `${relType?.replace(/_/g, ' ').toLowerCase()}: ${relTitle}` } : {})}
      style={{ display: 'block', color: 'inherit', textDecoration: 'none', width: 122, flexShrink: 0, borderRadius: 12, transform: hov ? 'translateY(-5px)' : 'none', transition: 'transform .4s cubic-bezier(.16,1,.3,1)', cursor: to ? 'pointer' : 'default' }}
    >
      <div style={{ width: 122, height: 172, background: C.surface, borderRadius: 12, border: `1px solid ${hov ? relColor + '99' : 'rgba(255,255,255,0.06)'}`, overflow: 'hidden', position: 'relative', transition: 'border-color .25s' }}>
        {cover ? <img src={cover} alt="" loading="lazy" style={{ width: '100%', height: '100%', objectFit: 'cover' }} /> : placeholder(24)}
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
    </Shell>
  )
}

// ── Saved reading platforms ───────────────────────────────────────────────────
// Platforms with a usable http(s) URL open in a new tab; the rest are text.
export function PlatformList({ platforms, isCompact }) {
  return (
    <span style={{ display: 'inline-flex', flexWrap: 'wrap', alignItems: 'baseline', columnGap: 4, rowGap: 2 }}>
      {platforms.map((p, i) => {
        const href = safeHttpUrl(p.url)
        const sep = i < platforms.length - 1 ? ',' : ''
        return (
          <span key={i}>
            {href ? (
              <a href={href} target="_blank" rel="noopener noreferrer"
                style={{ color: C.primary, textDecoration: 'underline', textDecorationColor: `${C.primary}66`, textUnderlineOffset: 3, display: 'inline-flex', alignItems: 'center', gap: 4, minHeight: isCompact ? 44 : 32 }}>
                {p.name || new URL(href).hostname}
                <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M7 17L17 7M9 7h8v8" /></svg>
                <span style={{ position: 'absolute', width: 1, height: 1, overflow: 'hidden', clip: 'rect(0 0 0 0)' }}> (opens in a new tab)</span>
              </a>
            ) : p.name}
            {sep}
          </span>
        )
      })}
    </span>
  )
}
