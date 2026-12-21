// client/src/pages/Valhalla/browse/FilterBar.jsx
import { C, FONT } from '../theme'
import { SORT_MODES, TYPE_FILTERS } from './browseQuery'
import { tinyLabel } from './styleBits'
import { FilterIcon, ChevronIcon } from './icons'
import { SortTab, TypePill } from './controls'

export default function FilterBar({ filters, setSortMode, setTypeFilter, panelOpen, setPanelOpen, panelId, genreYearCount, isCompact }) {
  return (
    <>
    {/* ── Sort tabs: segmented, rune-marked ── */}
    <div
      role="group"
      aria-label="Sort manga"
      className={isCompact ? 'browse-sorttabs' : 'hide-scroll'}
      style={isCompact ? {
        display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: 6,
        padding: 5, marginBottom: 18, borderRadius: 26,
        background: 'linear-gradient(180deg, rgba(38,26,19,0.7), rgba(26,18,14,0.55))',
        border: '1px solid rgba(255,255,255,0.07)',
        boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.05)',
      } : {
        display: 'flex', width: 'fit-content', maxWidth: '100%', overflowX: 'auto', gap: 4,
        padding: 5, marginBottom: 22, borderRadius: 999, boxSizing: 'border-box',
        background: 'linear-gradient(180deg, rgba(38,26,19,0.7), rgba(26,18,14,0.55))',
        border: '1px solid rgba(255,255,255,0.07)',
        boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.05), 0 10px 30px rgba(0,0,0,0.25)',
      }}
    >
      {SORT_MODES.map(mode => (
        <SortTab
          key={mode.key} mode={mode}
          active={filters.sort === mode.key}
          onClick={() => setSortMode(mode.key)}
          isCompact={isCompact}
        />
      ))}
    </div>

    {/* ── Realm (type) filter row, plus the genre & year toggle ── */}
    <div style={{ display: 'flex', alignItems: 'center', gap: isCompact ? 8 : 12, marginBottom: isCompact ? 14 : 18, minWidth: 0 }}>
      {!isCompact && (
        <>
          <span aria-hidden="true" style={tinyLabel}>Realm</span>
          <span aria-hidden="true" style={{ width: 1, height: 18, background: C.borderGold, flexShrink: 0 }} />
        </>
      )}
      <div
        role="group"
        aria-label="Filter by realm"
        className={isCompact ? 'hide-scroll' : undefined}
        style={{
          display: 'flex', gap: 8, alignItems: 'center', minWidth: 0, flex: 1,
          flexWrap: isCompact ? 'nowrap' : 'wrap',
          overflowX: isCompact ? 'auto' : 'visible',
          // room so focus rings and glows aren't clipped by the scroller
          padding: isCompact ? '5px 4px' : 0, margin: isCompact ? '-5px -4px' : 0,
        }}
      >
        {TYPE_FILTERS.map(f => (
          <TypePill key={f.key} filter={f} active={filters.type === f.key} onClick={() => setTypeFilter(f.key)} isCompact={isCompact} />
        ))}
      </div>
      <button
        type="button"
        onClick={() => setPanelOpen(o => !o)}
        aria-expanded={panelOpen}
        aria-controls={panelOpen ? panelId : undefined}
        aria-label={`Genre and year filters${genreYearCount ? ` (${genreYearCount} on)` : ''}`}
        style={{
          flexShrink: 0, display: 'inline-flex', alignItems: 'center', gap: 8, whiteSpace: 'nowrap',
          minHeight: isCompact ? 44 : 36, padding: isCompact ? '0 14px' : '0 16px', borderRadius: 999, cursor: 'pointer',
          fontFamily: FONT.display, fontSize: 10.5, fontWeight: 600, letterSpacing: '0.16em', textTransform: 'uppercase',
          color: panelOpen || genreYearCount ? C.gold : C.textMuted,
          background: panelOpen || genreYearCount ? C.goldSoft : 'rgba(16,11,8,0.6)',
          border: `1px solid ${panelOpen || genreYearCount ? C.gold + '66' : C.borderGold}`,
        }}
      >
        <FilterIcon size={14} />
        {isCompact ? null : 'Genre & year'}
        {genreYearCount > 0 && (
          <span aria-hidden="true" style={{
            display: 'inline-grid', placeItems: 'center', minWidth: 18, height: 18, borderRadius: 999, padding: '0 4px', boxSizing: 'border-box',
            fontSize: 10, fontWeight: 700, letterSpacing: 0, color: C.bg, background: C.gold,
          }}>{genreYearCount}</span>
        )}
        <ChevronIcon up={panelOpen} />
      </button>
    </div>
    </>
  )
}
