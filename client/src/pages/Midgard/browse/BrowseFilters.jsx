// client/src/pages/Midgard/browse/BrowseFilters.jsx
// Sort tabs, series / films, realm pills, then genre and year
import { C, FONT } from '../theme'
import KindToggle from '../KindToggle'
import { SORT_MODES, TYPE_FILTERS } from './browseConfig'
import { SortTab, TypePill, FilterSelect } from './BrowseControls'
import { tinyLabel } from './styles'

export default function BrowseFilters({
  topRef, isCompact, sortMode, setSortMode, kind, setKind, typeFilter, setTypeFilter,
  genre, setGenre, genreList, year, setYear, yearOptions, filtersOn, clearFilters,
}) {
  return (
    <>
      {/* ── Sort tabs: segmented, rune-marked ── */}
      <div
        ref={topRef}
        tabIndex={-1}
        role="group"
        aria-label="Sort dramas"
        className={isCompact ? 'browse-sorttabs' : 'hide-scroll'}
        style={isCompact ? {
          display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: 6,
          padding: 5, marginBottom: 18, borderRadius: 26, outline: 'none',
          background: 'linear-gradient(180deg, rgba(21,35,46,0.7), rgba(14,24,32,0.55))',
          border: '1px solid rgba(255,255,255,0.07)',
          boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.05)',
        } : {
          display: 'flex', width: 'fit-content', maxWidth: '100%', overflowX: 'auto', gap: 4,
          padding: 5, marginBottom: 22, borderRadius: 999, boxSizing: 'border-box', outline: 'none',
          background: 'linear-gradient(180deg, rgba(21,35,46,0.7), rgba(14,24,32,0.55))',
          border: '1px solid rgba(255,255,255,0.07)',
          boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.05), 0 10px 30px rgba(0,0,0,0.25)',
        }}
      >
        {SORT_MODES.map(mode => (
          <SortTab
            key={mode.key} mode={mode}
            active={sortMode === mode.key}
            onClick={() => setSortMode(mode.key)}
            isCompact={isCompact}
          />
        ))}
      </div>

      {/* ── Series / Films ── */}
      {isCompact && (
        <div style={{ marginBottom: 14 }}>
          <KindToggle kind={kind} onChange={setKind} isCompact label="Browse series or films" />
        </div>
      )}

      {/* ── Realm (country) filter row — single scrollable line on mobile ── */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: isCompact ? 14 : 16, minWidth: 0 }}>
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
            <TypePill key={f.key} filter={f} active={typeFilter === f.key} onClick={() => setTypeFilter(f.key)} isCompact={isCompact} />
          ))}
        </div>
        {!isCompact && <KindToggle kind={kind} onChange={setKind} label="Browse series or films" />}
      </div>

      {/* ── Genre + year ── */}
      <div role="group" aria-label="More filters" style={isCompact ? {
        display: 'grid', gridTemplateColumns: 'minmax(0, 1.4fr) minmax(0, 1fr)', gap: 8, marginBottom: 18,
      } : {
        display: 'flex', alignItems: 'center', gap: 10, marginBottom: 22, flexWrap: 'wrap',
      }}>
        {!isCompact && (
          <>
            <span aria-hidden="true" style={tinyLabel}>Refine</span>
            <span aria-hidden="true" style={{ width: 1, height: 18, background: C.borderGold, flexShrink: 0 }} />
          </>
        )}
        <div style={isCompact ? { minWidth: 0 } : { width: 210 }}>
          <FilterSelect
            label="Genre" anyLabel="All genres" isCompact={isCompact}
            value={genre} onChange={setGenre}
            options={genreList.map(g => ({ value: g.id, label: g.label }))}
          />
        </div>
        <div style={isCompact ? { minWidth: 0 } : { width: 140 }}>
          <FilterSelect
            label="Year" anyLabel="Any year" isCompact={isCompact}
            value={year} onChange={setYear}
            options={yearOptions}
          />
        </div>
        {filtersOn && (
          <button
            type="button"
            onClick={clearFilters}
            style={{
              gridColumn: isCompact ? '1 / -1' : undefined, justifySelf: isCompact ? 'start' : undefined,
              display: 'inline-flex', alignItems: 'center', gap: 7,
              minHeight: isCompact ? 44 : 38, padding: '0 14px', borderRadius: 999, cursor: 'pointer',
              fontFamily: FONT.display, fontSize: 10.5, fontWeight: 600, letterSpacing: '0.16em', textTransform: 'uppercase',
              color: C.textMuted, background: 'transparent', border: '1px solid rgba(255,255,255,0.12)',
              WebkitTapHighlightColor: 'transparent', touchAction: 'manipulation',
            }}
          >
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
            Clear filters
          </button>
        )}
      </div>
    </>
  )
}
