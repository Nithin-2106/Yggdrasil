// client/src/pages/Midgard/search/ResultsHeader.jsx
// "Results" with its count and the series / films switch, then the origin
// filter pills
import { C, FONT } from '../theme'
import { RuneStone, KnotRule } from '../ornaments'
import KindToggle from '../KindToggle'
import { FilterPill } from './SearchCards'
import { FILTERS } from './searchShared'

export function ResultsHeader({ count, loading, failed, kind, setKind, isCompact }) {
  return (
    <div className="mid-section" style={{ marginBottom: isCompact ? 16 : 20 }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: isCompact ? 10 : 14, minWidth: 0 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: isCompact ? 10 : 14, minWidth: 0 }}>
        <RuneStone rune="ᛚ" color={C.gold} size={isCompact ? 26 : 30} />
        <h2 style={{
          fontFamily: FONT.display, fontSize: isCompact ? 13 : 15, fontWeight: 700,
          letterSpacing: isCompact ? '0.16em' : '0.26em', color: C.text, margin: 0,
          textTransform: 'uppercase', whiteSpace: 'nowrap',
        }}>Results</h2>
        {!loading && !failed && (
          <span aria-live="polite" style={{
            fontSize: 11, color: C.primary, fontFamily: FONT.display, fontWeight: 600,
            border: `1px solid ${C.primary}44`, padding: '2px 9px', borderRadius: 999, background: C.primarySoft,
            whiteSpace: 'nowrap',
          }}>
            {count} result{count !== 1 ? 's' : ''}
          </span>
        )}
      </div>
      <KindToggle kind={kind} onChange={setKind} isCompact={isCompact} label="Search series or films" />
      </div>
      <KnotRule color={C.gold} style={{ marginTop: 12 }} />
    </div>
  )
}

// Single scrollable line on mobile, wraps on desktop
export function FilterPills({ counts, activeFilter, setActiveFilter, isCompact }) {
  return (
    <div
      role="group"
      aria-label="Filter by origin"
      className={isCompact ? 'hide-scroll' : undefined}
      style={{
        display: 'flex', gap: 8, alignItems: 'center',
        flexWrap: isCompact ? 'nowrap' : 'wrap',
        overflowX: isCompact ? 'auto' : 'visible',
        margin: isCompact ? '0 0 22px' : '0 0 30px',
        padding: isCompact ? '2px 2px 4px' : 0,
        minWidth: 0,
      }}
    >
      {FILTERS.map(f => (
        <FilterPill
          key={f.label}
          label={f.display}
          color={f.color}
          count={counts[f.label] || 0}
          active={activeFilter === f.label}
          onClick={() => setActiveFilter(f.label)}
          isCompact={isCompact}
        />
      ))}
    </div>
  )
}
