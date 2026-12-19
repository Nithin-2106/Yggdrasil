// client/src/pages/Midgard/browse/BrowseHeading.jsx
// The grid's heading (sort, realm, kind, genre, year) and its counts, over
// a knot rule
import { C, FONT } from '../theme'
import { RuneStone, KnotRule } from '../ornaments'
import { dot } from './styles'

export default function BrowseHeading({
  gridHeadRef, isCompact, activeMode, filterDef, kind, genreLabel, year,
  loading, status, count, allDone, tColor,
}) {
  return (
    <div ref={gridHeadRef} tabIndex={-1} style={{ marginBottom: isCompact ? 22 : 30, outline: 'none', scrollMarginTop: 'calc(84px + env(safe-area-inset-top, 0px))' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: isCompact ? 8 : 14 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: isCompact ? 10 : 14, minWidth: 0 }}>
          <RuneStone rune={activeMode.rune} color={C.gold} size={isCompact ? 26 : 30} />
          <div style={{ minWidth: 0 }}>
            <h2 style={{
              fontFamily: FONT.display, fontSize: isCompact ? 13 : 15, fontWeight: 700,
              letterSpacing: isCompact ? '0.16em' : '0.26em', color: C.text, margin: 0,
              textTransform: 'uppercase', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis',
            }}>{activeMode.label}</h2>
            <div style={{ marginTop: 4, fontFamily: FONT.story, fontStyle: 'italic', fontSize: isCompact ? 14 : 15, color: C.textMuted, overflowWrap: 'anywhere' }}>
              {filterDef?.label} {kind === 'movie' ? 'films' : 'series'}
              {genreLabel ? ` · ${genreLabel}` : ''}
              {year ? ` · ${year}` : ''}
            </div>
          </div>
        </div>
        <div style={{
          display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap',
          fontSize: 11, color: C.textDim, fontFamily: FONT.display, letterSpacing: '0.1em',
        }}>
          {loading ? (
            <span role="status" style={{ fontFamily: FONT.story, fontStyle: 'italic', fontSize: 15, letterSpacing: 0, color: C.textMuted }}>Fetching realm…</span>
          ) : status === 'ready' && count > 0 ? (
            <>
              <span>Showing <span style={{ color: tColor, fontWeight: 700 }}>{count.toLocaleString()}</span></span>
              {allDone && (
                <>
                  <span aria-hidden="true" style={dot} />
                  <span>all loaded</span>
                </>
              )}
            </>
          ) : null}
        </div>
      </div>
      <KnotRule color={C.gold} style={{ marginTop: 12 }} />
    </div>
  )
}
