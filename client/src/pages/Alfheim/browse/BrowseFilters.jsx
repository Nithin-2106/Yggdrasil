// client/src/pages/Alfheim/browse/BrowseFilters.jsx
// Sort tabs, the format row, and genre / year with "Clear filters"
import { C, FONT } from '../theme'
import { SORT_MODES, FORMAT_FILTERS, GENRES, DECADES, YEARS } from './browseConfig'
import { tinyLabel } from './styles'
import { SortTab, FormatPill, FilterSelect } from './controls'

// tabsRef: the sort tab group, so Back to top can move focus there
export default function BrowseFilters({ tabsRef, sortMode, formatFilter, genre, year, filtered, setParams, clearFilters, isCompact }) {
  return (
    <>
      {/* ── Sort tabs: segmented, rune-marked ── */}
      <div
        ref={tabsRef}
        role="group"
        aria-label="Sort anime"
        className={isCompact ? 'browse-sorttabs' : 'hide-scroll'}
        style={isCompact ? {
          display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: 6,
          padding: 5, marginBottom: 18, borderRadius: 26,
          background: 'linear-gradient(180deg, rgba(21,32,57,0.7), rgba(14,21,38,0.55))',
          border: '1px solid rgba(255,255,255,0.07)',
          boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.05)',
        } : {
          display: 'flex', width: 'fit-content', maxWidth: '100%', overflowX: 'auto', gap: 4,
          padding: 5, marginBottom: 22, borderRadius: 999, boxSizing: 'border-box',
          background: 'linear-gradient(180deg, rgba(21,32,57,0.7), rgba(14,21,38,0.55))',
          border: '1px solid rgba(255,255,255,0.07)',
          boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.05), 0 10px 30px rgba(0,0,0,0.25)',
        }}
      >
        {SORT_MODES.map(mode => (
          <SortTab
            key={mode.key} mode={mode}
            active={sortMode === mode.key}
            onClick={() => setParams({ browse: mode.key })}
            isCompact={isCompact}
          />
        ))}
      </div>

      {/* ── Format filter row — single scrollable line on mobile ── */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 12, minWidth: 0 }}>
        {!isCompact && (
          <>
            <span aria-hidden="true" style={tinyLabel}>Format</span>
            <span aria-hidden="true" style={{ width: 1, height: 18, background: C.borderGold, flexShrink: 0 }} />
          </>
        )}
        <div
          role="group"
          aria-label="Filter by format"
          className={isCompact ? 'hide-scroll' : undefined}
          style={{
            display: 'flex', gap: 8, alignItems: 'center', minWidth: 0, flex: 1,
            flexWrap: isCompact ? 'nowrap' : 'wrap',
            overflowX: isCompact ? 'auto' : 'visible',
            // room so focus rings and glows aren't clipped by the scroller
            padding: isCompact ? '5px 4px' : 0, margin: isCompact ? '-5px -4px' : 0,
          }}
        >
          {FORMAT_FILTERS.map(f => (
            <FormatPill key={f.key} filter={f} active={formatFilter === f.key} onClick={() => setParams({ format: f.key })} isCompact={isCompact} />
          ))}
        </div>
      </div>

      {/* ── Genre + year, and the way back to everything ── */}
      <div style={{ display: 'flex', alignItems: 'center', gap: isCompact ? 8 : 12, flexWrap: 'wrap', marginBottom: isCompact ? 18 : 22, minWidth: 0 }}>
        {!isCompact && (
          <>
            <span aria-hidden="true" style={tinyLabel}>Refine</span>
            <span aria-hidden="true" style={{ width: 1, height: 18, background: C.borderGold, flexShrink: 0 }} />
          </>
        )}
        <div style={{ display: 'flex', gap: 8, minWidth: 0, flex: isCompact ? '1 1 100%' : '0 1 auto' }}>
          <FilterSelect label="Genre" value={genre} onChange={v => setParams({ genre: v })} isCompact={isCompact}>
            <option value="">All genres</option>
            {GENRES.map(g => <option key={g} value={g}>{g}</option>)}
          </FilterSelect>
          <FilterSelect label="Year" value={year} onChange={v => setParams({ year: v })} isCompact={isCompact}>
            <option value="">Any year</option>
            <optgroup label="Decades">
              {DECADES.map(d => <option key={d} value={d}>{d}</option>)}
            </optgroup>
            <optgroup label="Years">
              {YEARS.map(y => <option key={y} value={y}>{y}</option>)}
            </optgroup>
          </FilterSelect>
        </div>
        {filtered && (
          <button
            type="button"
            onClick={clearFilters}
            style={{
              display: 'inline-flex', alignItems: 'center', gap: 7, flexShrink: 0,
              minHeight: 44, padding: '0 16px', borderRadius: 999, cursor: 'pointer',
              fontFamily: FONT.display, fontSize: 10.5, fontWeight: 600, letterSpacing: '0.16em', textTransform: 'uppercase',
              color: C.textMuted, background: 'transparent', border: '1px solid rgba(255,255,255,0.14)',
              WebkitTapHighlightColor: 'transparent', touchAction: 'manipulation',
            }}
          >
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
            Clear filters
          </button>
        )}
      </div>
    </>
  )
}
