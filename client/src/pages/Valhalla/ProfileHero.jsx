// The profile header shared by the Character and Person pages: portrait,
// names (spoiler names behind a tap), favourites, and facts passed in.
import { useState } from 'react'
import { C, FONT } from './theme'
import { Filigree, ShieldEmblem } from './ornaments'

/** Profile header shared by the Character and Person pages. */
export default function ProfileHero({ image, name, native, alt, altSpoiler, favourites, children, isCompact, kind }) {
  const [showAltSpoiler, setShowAltSpoiler] = useState(false)
  return (
    <div style={{ position: 'relative', marginBottom: isCompact ? 40 : 56, borderRadius: isCompact ? 18 : 24, overflow: 'hidden', border: `1px solid ${C.borderGold}`, boxShadow: '0 30px 80px rgba(0,0,0,0.5)', background: 'linear-gradient(135deg, rgba(38,26,19,0.85), rgba(16,11,8,0.92))' }}>
      <div aria-hidden="true" style={{ position: 'absolute', inset: 0, background: `radial-gradient(60% 70% at 10% 0%, ${C.primary}22, transparent 60%), radial-gradient(50% 60% at 100% 100%, ${C.aurora}18, transparent 60%)` }} />
      <Filigree color={C.gold} size={18} opacity={0.6} inset={12} />
      <div style={{ position: 'relative', display: 'flex', gap: isCompact ? 20 : 44, flexDirection: isCompact ? 'column' : 'row', alignItems: isCompact ? 'center' : 'flex-start', padding: isCompact ? '26px 18px' : '44px 48px' }}>
        <div style={{ width: isCompact ? 180 : 230, flexShrink: 0, aspectRatio: '3 / 4', borderRadius: 16, overflow: 'hidden', border: `1px solid ${C.gold}66`, boxShadow: '0 24px 60px rgba(0,0,0,0.75)', background: C.surface }}>
          {image
            ? <img src={image} alt={`${name} (${kind})`} style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
            : <div style={{ width: '100%', height: '100%', display: 'grid', placeItems: 'center' }}><ShieldEmblem size={44} color={C.textDim} strokeWidth={1} /></div>}
        </div>
        <div style={{ flex: 1, minWidth: 0, width: isCompact ? '100%' : 'auto', display: 'flex', flexDirection: 'column', gap: 16, textAlign: isCompact ? 'center' : 'left', alignItems: isCompact ? 'center' : 'stretch' }}>
          <div>
            <div style={{ fontFamily: FONT.display, fontSize: 'max(10px, var(--fs-min))', letterSpacing: 'min(0.3em, var(--ls-max))', color: C.primary, textTransform: 'uppercase', marginBottom: 8 }}>{kind}</div>
            <h2 style={{ fontFamily: FONT.display, fontSize: 'clamp(26px, 3.4vw, 44px)', fontWeight: 700, color: C.text, margin: 0, lineHeight: 1.12, overflowWrap: 'anywhere' }}>{name}</h2>
            {native && <div style={{ fontSize: 16, color: C.textMuted, marginTop: 8, overflowWrap: 'anywhere' }}>{native}</div>}
            {alt?.length > 0 && (
              <div style={{ fontSize: 16, color: C.textDim, marginTop: 6, fontFamily: FONT.story, fontStyle: 'italic', overflowWrap: 'anywhere' }}>
                Also known as {alt.slice(0, 6).join(', ')}
              </div>
            )}
            {altSpoiler?.length > 0 && (
              showAltSpoiler ? (
                <div style={{ fontSize: 15, color: C.red, marginTop: 6, fontFamily: FONT.story, fontStyle: 'italic', overflowWrap: 'anywhere' }}>
                  <span className="val-sr">Spoiler names: </span>{altSpoiler.join(', ')}
                </div>
              ) : (
                <button type="button" className="val-x-chip val-x-spoiler" onClick={() => setShowAltSpoiler(true)} style={{ marginTop: 8, color: C.red, borderColor: `${C.red}55` }}>
                  {altSpoiler.length} spoiler name{altSpoiler.length === 1 ? '' : 's'} · show
                </button>
              )
            )}
          </div>
          {favourites > 0 && (
            <div style={{ display: 'inline-flex', alignItems: 'center', gap: 8, fontFamily: FONT.display, fontSize: 15, fontWeight: 700, color: C.red }}>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 21s-7.5-4.6-9.6-9.3C1 8.6 2.9 5 6.4 5c2 0 3.5 1.1 4.3 2.4h2.6C14.1 6.1 15.6 5 17.6 5c3.5 0 5.4 3.6 4 6.7C19.5 16.4 12 21 12 21z" /></svg>
              {favourites.toLocaleString()} <span style={{ fontSize: 'max(11px, var(--fs-min))', color: C.textMuted, letterSpacing: 'min(0.16em, var(--ls-max))', fontWeight: 600 }}>FAVOURITES</span>
            </div>
          )}
          {children}
        </div>
      </div>
    </div>
  )
}

