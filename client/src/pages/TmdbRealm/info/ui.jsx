// The Info page's shared building blocks: section headings, glass panels,
// the loading skeleton and the hero's metrics.
import { RuneStone, KnotRule } from '../ornaments'
import { useRealm } from '../realmContext'
import { FONT } from '../fonts'

export function SectionDivider({ title, rune, right }) {
  const { C } = useRealm()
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

export function Panel({ children, style }) {
  const { C, Filigree } = useRealm()
  return (
    <div style={{
      position: 'relative', borderRadius: 16,
      background: `linear-gradient(180deg, rgba(${C.rgb.raised},0.72), rgba(${C.rgb.panel},0.6))`,
      border: '1px solid rgba(255,255,255,0.07)',
      boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.05)',
      ...style,
    }}>
      <Filigree color={C.gold} size={12} opacity={0.45} />
      {children}
    </div>
  )
}

function SkeletonBlock({ w = '100%', h = '16px', style = {} }) {
  const { shimmerBg } = useRealm().styles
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
      <SkeletonBlock w="100%" h="90px" style={{ marginBottom: 56 }} />
      <SkeletonBlock w="100px" h="14px" style={{ marginBottom: 16 }} />
      <div style={{ display: 'grid', gridTemplateColumns: `repeat(auto-fill, minmax(${isCompact ? 96 : 112}px, 1fr))`, gap: '18px 14px' }}>
        {Array.from({ length: isCompact ? 6 : 12 }).map((_, i) => (
          <div key={i} style={{ display: 'flex', flexDirection: 'column', gap: 7 }}>
            <SkeletonBlock h="0" style={{ aspectRatio: '3 / 4', height: 'auto', borderRadius: 12 }} />
            <SkeletonBlock w="80%" h="12px" />
            <SkeletonBlock w="60%" h="10px" />
          </div>
        ))}
      </div>
    </div>
  )
}

// ── A metric in the hero (score, votes…) ─────────────────────────────────────
export function HeroStat({ label, rune, children, sub }) {
  const { C } = useRealm()
  const { statLabel } = useRealm().styles
  return (
    <div style={{ minWidth: 0 }}>
      <div style={{ ...statLabel, display: 'flex', alignItems: 'center', gap: 6 }}>
        <span aria-hidden="true" style={{ color: C.gold }}>{rune}</span>{label}
      </div>
      {children}
      {sub && <div style={{ fontSize: 11, color: C.textDim, marginTop: 4 }}>{sub}</div>}
    </div>
  )
}
