// client/src/pages/Valhalla/info/infoUi.jsx
// The Info page's building blocks: section headings, glass panels, the
// loading skeleton and the hero's stat blocks.
import { C, FONT } from '../theme'
import { Filigree, RuneStone, KnotRule } from '../ornaments'
import { tinyLabel, shimmerBg } from './styleBits'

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
      background: 'linear-gradient(180deg, rgba(38,26,19,0.72), rgba(26,18,14,0.6))',
      border: '1px solid rgba(255,255,255,0.07)',
      boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.05)',
      ...style,
    }}>
      <Filigree color={accent} size={12} opacity={0.45} />
      {children}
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
        <div style={{ flex: 1, minWidth: isCompact ? 0 : 280, width: isCompact ? '100%' : 'auto', display: 'flex', flexDirection: 'column', gap: 18 }}>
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

// ── A metric in the hero (score, popularity…) ────────────────────────────────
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
