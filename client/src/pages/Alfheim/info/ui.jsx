// client/src/pages/Alfheim/info/ui.jsx
// The Info page's building blocks: section headings, panels, the loading
// skeleton, hero metrics and the trailer
import { useState } from 'react'
import { C, FONT } from '../theme'
import { Filigree, RuneStone, ElvenStar, KnotRule } from '../ornaments'
import { tinyLabel, shimmerBg } from './styles'

// ── Shared UI ─────────────────────────────────────────────────────────────────

export function SectionDivider({ title, rune, right }) {
  return (
    <div style={{ marginBottom: 24 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
        {rune && <RuneStone rune={rune} color={C.gold} size={30} />}
        <h3 style={{ fontFamily: FONT.display, fontSize: 14, fontWeight: 700, letterSpacing: '0.3em', color: C.text, margin: 0, textTransform: 'uppercase' }}>
          {title}
        </h3>
        <div style={{ flex: 1 }} />
        {right && <span style={{ fontSize: 11, color: C.textMuted, fontFamily: FONT.display, letterSpacing: '0.12em' }}>{right}</span>}
      </div>
      <KnotRule color={C.gold} style={{ marginTop: 12 }} />
    </div>
  )
}

export function Panel({ children, style, accent = C.gold }) {
  return (
    <div style={{
      position: 'relative', borderRadius: 16,
      background: 'linear-gradient(180deg, rgba(21,32,57,0.72), rgba(14,21,38,0.6))',
      border: '1px solid rgba(255,255,255,0.07)',
      boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.05)',
      ...style,
    }}>
      <Filigree color={accent} size={12} opacity={0.45} />
      {children}
    </div>
  )
}

export function Placeholder({ size = 30 }) {
  return (
    <div style={{ width: '100%', height: '100%', display: 'grid', placeItems: 'center', background: `radial-gradient(circle at 50% 40%, ${C.surfaceHover}, ${C.bg})` }}>
      <ElvenStar size={size} color={C.textDim} strokeWidth={1.2} />
    </div>
  )
}

export function SkeletonBlock({ w = '100%', h = '16px', style = {} }) {
  return <div style={{ width: w, height: h, borderRadius: 8, ...shimmerBg, ...style }} />
}

export function Spinner({ isCompact }) {
  return (
    <div style={{ padding: '0 0 60px' }}>
      <SkeletonBlock w="120px" h="14px" style={{ marginBottom: 36 }} />
      <div style={{ display: 'flex', gap: isCompact ? 24 : 52, flexWrap: 'wrap', marginBottom: 60, justifyContent: isCompact ? 'center' : 'flex-start' }}>
        <SkeletonBlock w={isCompact ? '200px' : '250px'} h={isCompact ? '290px' : '360px'} style={{ flexShrink: 0, borderRadius: 16 }} />
        <div style={{ flex: 1, minWidth: 280, display: 'flex', flexDirection: 'column', gap: 18 }}>
          <div style={{ display: 'flex', gap: 8 }}>
            <SkeletonBlock w="80px" h="26px" />
            <SkeletonBlock w="80px" h="26px" />
          </div>
          <SkeletonBlock w="70%" h="44px" />
          <SkeletonBlock w="40%" h="20px" />
          <div style={{ display: 'flex', gap: 36 }}>
            <SkeletonBlock w="80px" h="60px" />
            <SkeletonBlock w="80px" h="60px" />
          </div>
          <div style={{ display: 'flex', gap: 7, flexWrap: 'wrap' }}>
            {[90, 70, 110, 80].map((w, i) => <SkeletonBlock key={i} w={`${w}px`} h="26px" />)}
          </div>
        </div>
      </div>
      <SkeletonBlock w="160px" h="14px" style={{ marginBottom: 16 }} />
      <SkeletonBlock w="100%" h="90px" />
    </div>
  )
}

// ── Trailer section ───────────────────────────────────────────────────────────
export function TrailerSection({ trailer, isCompact }) {
  const [active, setActive] = useState(false)
  if (!trailer?.id || trailer.site !== 'youtube') {
    return <div style={{ color: C.textDim, fontSize: 13 }}>No trailer available</div>
  }
  const thumb = trailer.thumbnail || `https://img.youtube.com/vi/${trailer.id}/mqdefault.jpg`
  const w = isCompact ? '100%' : 440

  return (
    <div style={{ width: w, maxWidth: '100%', aspectRatio: '16 / 9', borderRadius: 16, overflow: 'hidden', position: 'relative', border: `1px solid ${C.borderGold}`, boxShadow: '0 18px 44px rgba(0,0,0,0.55)' }}>
      {!active ? (
        <button type="button" onClick={() => setActive(true)} aria-label="Play trailer" style={{ position: 'absolute', inset: 0, padding: 0, border: 'none', cursor: 'pointer', background: C.bg }}>
          <img src={thumb} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
          <span style={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', background: 'radial-gradient(circle, rgba(7,11,22,0.2), rgba(7,11,22,0.65))' }}>
            <span style={{ width: 62, height: 62, borderRadius: '50%', display: 'grid', placeItems: 'center', background: `linear-gradient(135deg, ${C.gold}, #E3B45F)`, boxShadow: `0 0 0 8px ${C.gold}22, 0 0 30px ${C.gold}66` }}>
              <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.5v13l11-6.5z" fill={C.bg} /></svg>
            </span>
          </span>
        </button>
      ) : (
        <iframe
          src={`https://www.youtube.com/embed/${trailer.id}?autoplay=1`}
          style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', border: 'none' }}
          allow="autoplay; encrypted-media" allowFullScreen title="Trailer"
        />
      )}
    </div>
  )
}

// ── A metric in the hero (score, members…) ───────────────────────────────────
export function HeroStat({ label, rune, children, sub }) {
  return (
    <div style={{ minWidth: 0 }}>
      <div style={{ ...tinyLabel, display: 'flex', alignItems: 'center', gap: 6 }}>
        <span aria-hidden="true" style={{ color: C.gold }}>{rune}</span>{label}
      </div>
      {children}
      {sub && <div style={{ fontSize: 11, color: C.textDim, marginTop: 4 }}>{sub}</div>}
    </div>
  )
}
