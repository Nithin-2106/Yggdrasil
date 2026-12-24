// How a TMDB realm's rail looks while it loads, or when it failed
import { SectionHeader, RailSkeleton } from '../../../components/dashboard/DashUI'
import { sectionGap } from '../../../components/dashboard/dashKit'
import { useRealm } from '../realmContext'
import { FONT } from '../fonts'

// A rail still loading: its header over skeleton cards
export function RailLoading({ title, rune, isCompact }) {
  return (
    <section style={sectionGap(isCompact)}>
      <SectionHeader title={title} rune={rune} isCompact={isCompact} />
      <RailSkeleton isCompact={isCompact} />
    </section>
  )
}

// Small in-rail failure notice: the rail keeps its place and offers Retry.
export function InlineError({ text, onRetry, isCompact }) {
  const { C } = useRealm()
  return (
    <div role="alert" style={{
      display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap',
      gap: 12, padding: isCompact ? '12px 14px' : '14px 20px', borderRadius: 14,
      background: `linear-gradient(90deg, ${C.red}12, rgba(${C.rgb.panel},0.55) 60%)`,
      border: `1px solid ${C.red}33`, minWidth: 0,
    }}>
      <span style={{ fontFamily: FONT.story, fontStyle: 'italic', fontSize: 16, color: C.textMuted, minWidth: 0 }}>{text}</span>
      {onRetry && (
        <button type="button" onClick={onRetry} style={{
          fontFamily: FONT.display, fontSize: 'max(10.5px, var(--fs-min))', fontWeight: 600, letterSpacing: 'min(0.2em, var(--ls-max))',
          color: C.gold, background: C.goldSoft, border: `1px solid ${C.borderGold}`,
          borderRadius: 999, padding: '0 18px', minHeight: 44, cursor: 'pointer', flexShrink: 0,
        }}>RETRY</button>
      )}
    </div>
  )
}

export function RailError({ title, rune, onRetry, isCompact }) {
  return (
    <section className="mid-section" style={sectionGap(isCompact)}>
      <SectionHeader title={title} rune={rune} isCompact={isCompact} />
      <InlineError text="Couldn’t load this rail." onRetry={onRetry} isCompact={isCompact} />
    </section>
  )
}
