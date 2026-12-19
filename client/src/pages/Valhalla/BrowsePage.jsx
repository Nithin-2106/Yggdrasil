// client/src/pages/Valhalla/BrowsePage.jsx
//
// Browse AniList's manga by Trending / Top Rated / Popular / Recent, with
// type (country), genre and year filters. One page loads at first and
// "Show more" adds the next, so AniList's shared ~30-a-minute budget is
// never spent in a burst. Everything the reader picks lives in the URL,
// and what's been loaded is kept for the tab (sessionStorage, public
// AniList data only), so Back and reloads come back to the same cards
// and the same spot.
//
// The pieces live in ./browse/.
import { useState, useRef, useId } from 'react'
import { useIsCompact } from '../../hooks/useMediaQuery'
import { usePageTitle } from '../../hooks/usePageTitle'
import { C, FONT } from './theme'
import { RuneStone, KnotRule } from './ornaments'
import { useUrlParams } from './urlState'
import { ErrorNotice, AniListBusyNote } from './StatusNotes'
import { useAuth } from '../../context/AuthContext'
import { useMangaList } from './listCache'
import { SORT_MODES, TYPE_FILTERS, clampYear, readFilters, viewKey } from './browse/browseQuery'
import MangaCard, { SkeletonCard } from './browse/MangaCard'
import { ShowMoreButton, ActiveChip, BackToTop } from './browse/controls'
import FilterPanel from './browse/FilterPanel'
import FilterBar from './browse/FilterBar'
import { NothingFound, SagaEnd } from './browse/BrowseEnds'
import { useBrowseView } from './browse/useBrowseView'
import { useBrowseScroll } from './browse/useBrowseScroll'

export default function BrowsePage() {
  usePageTitle('Browse · Valhalla')
  // The reader's list, for the "in my list" chips and the ⋯ menus
  const { user, loading: authLoading } = useAuth()
  useMangaList(user, authLoading)
  // Sort, type, genres and years live in the URL
  // (?sort=&type=&genres=&from=&to=), so Back and links restore them
  const [params, updateParams] = useUrlParams()
  const filters = readFilters(params)
  const key = viewKey(filters)
  const isCompact = useIsCompact()
  const panelId  = useId()
  const headingRef = useRef(null)

  const { view, current, showMore, retryFirst, gridRef } = useBrowseView(key)
  const { farDown, backToTop } = useBrowseScroll(view, headingRef)

  const genreYearCount = filters.genres.length + (filters.from || filters.to ? 1 : 0)
  const hasFilters = filters.type !== 'all' || genreYearCount > 0
  const [panelOpen, setPanelOpen] = useState(false)

  // ── Filter changes (each replaces the URL entry, so Back leaves Browse) ──
  const setSortMode   = k => updateParams({ sort: k === 'trending' ? null : k })
  const setTypeFilter = k => updateParams({ type: k === 'all' ? null : k })
  const toggleGenre = g => {
    const next = filters.genres.includes(g) ? filters.genres.filter(x => x !== g) : [...filters.genres, g].sort()
    updateParams({ genres: next.join(',') || null })
  }
  const setYear = (which, value) => {
    const y = clampYear(value)
    let from = which === 'from' ? y : filters.from
    let to   = which === 'to'   ? y : filters.to
    if (from && to && from > to) [from, to] = [to, from]
    updateParams({ from, to })
  }
  const clearFilters = () => updateParams({ type: null, genres: null, from: null, to: null })

  const items      = current?.items || []
  const status     = current?.status || 'loading'
  const ended      = !!current?.ended
  const firstLoad  = status === 'loading'
  const loadingMore = status === 'more'
  const activeType  = TYPE_FILTERS.find(f => f.key === filters.type)
  const activeColor = activeType?.color || C.primary
  const activeMode  = SORT_MODES.find(m => m.key === filters.sort) || SORT_MODES[0]
  const yearLabel = filters.from && filters.to
    ? (filters.from === filters.to ? String(filters.from) : `${filters.from}–${filters.to}`)
    : filters.from ? `From ${filters.from}` : filters.to ? `Up to ${filters.to}` : null

  return (
    <div className="val-section" style={{ width: '100%', minWidth: 0 }}>
      <style>{`
        .val-br-spin { animation: val-br-turn 2.4s linear infinite; }
        @keyframes val-br-turn { to { transform: rotate(360deg); } }
        .val-br-more:not([aria-disabled="true"]):hover { background: ${C.goldSoft} !important; border-color: ${C.gold}aa !important; }
        .val-br-chip:hover, .val-br-genre:hover { filter: brightness(1.15); }
        .val-br-top:hover { background: rgba(38,26,19,0.95) !important; }
        @media (prefers-reduced-motion: reduce) { .val-br-spin { animation: none; } }
      `}</style>

      <FilterBar
        filters={filters} setSortMode={setSortMode} setTypeFilter={setTypeFilter}
        panelOpen={panelOpen} setPanelOpen={setPanelOpen} panelId={panelId}
        genreYearCount={genreYearCount} isCompact={isCompact}
      />

      {panelOpen && (
        <FilterPanel
          id={panelId}
          filters={filters}
          onToggleGenre={toggleGenre}
          onYear={setYear}
          onClear={clearFilters}
          hasFilters={hasFilters}
          isCompact={isCompact}
        />
      )}

      {/* Filters that are on, each removable, and Clear filters */}
      {!panelOpen && genreYearCount > 0 && (
        <div role="group" aria-label="Filters on" style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 6, marginBottom: isCompact ? 16 : 20 }}>
          {filters.genres.map(g => <ActiveChip key={g} label={g} onRemove={() => toggleGenre(g)} />)}
          {yearLabel && <ActiveChip label={yearLabel} onRemove={() => updateParams({ from: null, to: null })} />}
          <button type="button" onClick={clearFilters} style={{
            minHeight: 36, padding: '0 12px', borderRadius: 999, cursor: 'pointer', background: 'transparent', border: 'none',
            fontFamily: FONT.story, fontStyle: 'italic', fontSize: 15, color: C.textMuted, textDecoration: 'underline', textUnderlineOffset: 3,
          }}>Clear filters</button>
        </div>
      )}

      {/* ── Heading + count, over a knot rule ── */}
      <div style={{ marginBottom: isCompact ? 22 : 30 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: isCompact ? 8 : 14 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: isCompact ? 10 : 14, minWidth: 0 }}>
            <RuneStone rune={activeMode.rune} color={C.gold} size={isCompact ? 26 : 30} />
            <h2 ref={headingRef} tabIndex={-1} style={{
              fontFamily: FONT.display, fontSize: isCompact ? 13 : 15, fontWeight: 700,
              letterSpacing: isCompact ? '0.16em' : '0.26em', color: C.text, margin: 0, outline: 'none',
              textTransform: 'uppercase', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis',
            }}>{activeMode.label}</h2>
          </div>
          <div aria-live="polite" style={{
            display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap',
            fontSize: 11, color: C.textDim, fontFamily: FONT.display, letterSpacing: '0.1em',
          }}>
            {firstLoad ? (
              <span style={{ fontFamily: FONT.story, fontStyle: 'italic', fontSize: 15, letterSpacing: 0, color: C.textMuted }}>Consulting the runes…</span>
            ) : status === 'error' ? null : (
              <span>Showing <span style={{ color: activeColor, fontWeight: 700 }}>{items.length.toLocaleString()}</span>{ended && items.length ? ' · all' : ''}</span>
            )}
          </div>
        </div>
        <KnotRule color={C.gold} style={{ marginTop: 12 }} />
        {(firstLoad || loadingMore) && <AniListBusyNote style={{ marginTop: 14 }} />}
      </div>

      {/* ── First load failed ── */}
      {status === 'error' && (
        <ErrorNotice message="Couldn't load these titles from AniList." onRetry={retryFirst} />
      )}

      {/* ── Grid ── */}
      {(firstLoad || items.length > 0) && (
        <div ref={gridRef} aria-busy={firstLoad || loadingMore} style={{
          display: 'grid',
          gridTemplateColumns: `repeat(auto-fill, minmax(${isCompact ? '100px' : '160px'}, 1fr))`,
          gap: isCompact ? '18px 10px' : '28px 18px',
          marginBottom: 32,
        }}>
          {firstLoad && !items.length
            ? Array.from({ length: isCompact ? 12 : 24 }).map((_, i) => <SkeletonCard key={i} />)
            : items.map(item => <MangaCard key={item.id} item={item} isCompact={isCompact} />)
          }
        </div>
      )}

      {/* ── Nothing for this combination ── */}
      {status === 'idle' && ended && items.length === 0 && (
        <NothingFound hasFilters={hasFilters} onClear={clearFilters} isCompact={isCompact} />
      )}

      {/* ── Show more / its error / the end ── */}
      {(status === 'idle' || loadingMore) && !ended && (
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10, padding: '4px 0 56px' }}>
          {items.length === 0 && (
            <div style={{ fontFamily: FONT.story, fontStyle: 'italic', fontSize: 16, color: C.textMuted, textAlign: 'center' }}>
              Nothing with a cover on the first pages yet.
            </div>
          )}
          <ShowMoreButton onClick={showMore} busy={loadingMore} isCompact={isCompact} />
        </div>
      )}
      {status === 'moreError' && (
        <ErrorNotice compact message="Couldn't load more titles." onRetry={showMore} style={{ margin: '0 0 56px' }} />
      )}
      {status === 'idle' && ended && items.length > 0 && (
        <SagaEnd />
      )}

      {farDown && <BackToTop onClick={backToTop} isCompact={isCompact} />}
    </div>
  )
}
