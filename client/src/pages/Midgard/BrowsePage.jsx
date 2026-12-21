// client/src/pages/Midgard/BrowsePage.jsx
//
// Browse TMDB's Asian dramas and films by sort, realm (country), genre and
// year. The first load is light: page 1 for each country of the realm, two
// requests at a time. More titles come only when the user asks for them
// ("Show more"), never from a scroll listener. Everything that defines the
// view lives in the URL, so Back and shared links restore it; the loaded
// titles and scroll position are kept for this tab (sessionStorage), so Back
// from a drama lands where the user was without refetching.
// The pieces live in ./browse/.
import { useRef, useMemo } from 'react'
import { useIsCompact } from '../../hooks/useMediaQuery'
import { C } from './theme'
import { usePageTitle } from '../../hooks/usePageTitle'
import { SORT_MODES, TYPE_FILTERS, MIN_YEAR, thisYear } from './browse/browseConfig'
import { srOnly } from './browse/styles'
import { useBrowseParams } from './browse/useBrowseParams'
import { useBrowseLoader } from './browse/useBrowseLoader'
import { SkeletonCard, DramaCard } from './browse/BrowseCards'
import { BrowseError, BackToTop, EmptyResults, ShowMore, EndOfResults } from './browse/BrowseStatus'
import BrowseFilters from './browse/BrowseFilters'
import BrowseHeading from './browse/BrowseHeading'

export default function BrowsePage() {
  usePageTitle('Browse · Midgard')
  const {
    sortMode, typeFilter, kind, genreList, genre, year, filtersOn,
    setSortMode, setTypeFilter, setKind, setGenre, setYear, clearFilters,
  } = useBrowseParams()
  const isCompact = useIsCompact()

  const { current, items, status, more, showMore, retryLoad, announce } = useBrowseLoader({ kind, typeFilter, sortMode, genre, year })
  const topRef = useRef(null)
  const gridHeadRef = useRef(null)

  const filterDef  = TYPE_FILTERS.find(f => f.key === typeFilter)
  const tColor     = filterDef?.color || C.primary
  const activeMode = SORT_MODES.find(m => m.key === sortMode) || SORT_MODES[0]
  const loading    = status === 'loading'
  const allDone    = (filterDef?.countries || []).every(c => current.cursors[c]?.done)
  const canShowMore = status === 'ready' && !allDone
  const noun       = kind === 'movie' ? 'films' : 'dramas'
  const offline    = typeof navigator !== 'undefined' && navigator.onLine === false
  const genreLabel = genre != null ? genreList.find(g => g.id === genre)?.label : null
  // Upcoming can only be this year or next; the other views look back
  const upcoming = sortMode === 'upcoming'
  const yearOptions = useMemo(() => {
    const out = []
    const top = upcoming ? thisYear() + 1 : thisYear()
    const bottom = upcoming ? thisYear() : MIN_YEAR
    for (let y = top; y >= bottom; y--) out.push({ value: y, label: String(y) })
    return out
  }, [upcoming])

  return (
    <div className="mid-section" style={{ width: '100%', minWidth: 0 }}>
      <style>{`
        .mid-br-select option { background: ${C.surface}; color: ${C.text}; }
        .mid-br-select:hover { border-color: ${C.gold}99 !important; }
        .mid-br-spin { animation: mid-br-turn .9s linear infinite; }
        @keyframes mid-br-turn { to { transform: rotate(360deg); } }
        .mid-br-more { transition: transform .25s cubic-bezier(.16,1,.3,1), box-shadow .25s, background .25s; }
        .mid-br-more:not(:disabled):hover { transform: translateY(-2px); box-shadow: 0 0 26px ${C.gold}33 !important; }
        .mid-br-top:hover { background: rgba(21,35,46,0.95) !important; }
        @media (prefers-reduced-motion: reduce) {
          .mid-br-spin { animation-duration: 2.4s; }
          .mid-br-more, .mid-br-top { transition: none !important; }
        }
      `}</style>

      {/* ── Sort tabs · series / films · realm · genre + year ── */}
      <BrowseFilters
        topRef={topRef} isCompact={isCompact}
        sortMode={sortMode} setSortMode={setSortMode}
        kind={kind} setKind={setKind}
        typeFilter={typeFilter} setTypeFilter={setTypeFilter}
        genre={genre} setGenre={setGenre} genreList={genreList}
        year={year} setYear={setYear} yearOptions={yearOptions}
        filtersOn={filtersOn} clearFilters={clearFilters}
      />

      {/* ── Heading + counts, over a knot rule ── */}
      <BrowseHeading
        gridHeadRef={gridHeadRef} isCompact={isCompact}
        activeMode={activeMode} filterDef={filterDef} kind={kind} genreLabel={genreLabel} year={year}
        loading={loading} status={status} count={items.length} allDone={allDone} tColor={tColor}
      />

      {/* ── Grid ── */}
      {(loading || items.length > 0) && (
        <div style={{
          display: 'grid',
          gridTemplateColumns: `repeat(auto-fill, minmax(${isCompact ? '100px' : '160px'}, 1fr))`,
          gap: isCompact ? '18px 10px' : '28px 18px',
          marginBottom: 32,
        }}>
          {loading
            ? Array.from({ length: isCompact ? 9 : 18 }).map((_, i) => <SkeletonCard key={i} />)
            : items.map(item => (
                <DramaCard key={item.id} item={item} kind={kind} isCompact={isCompact} />
              ))
          }
        </div>
      )}

      {/* Screen readers hear how many a "Show more" added */}
      <div aria-live="polite" style={srOnly}>{announce}</div>

      {/* ── First load failed ── */}
      {status === 'error' && (
        <BrowseError
          text={offline ? 'You’re offline.' : `Couldn’t reach TMDB to load these ${noun}.`}
          detail={offline ? 'Lists you’ve already browsed on this device still open. Try again once you’re back online.' : null}
          onRetry={retryLoad}
          isCompact={isCompact}
        />
      )}

      {/* ── Empty state ── */}
      {status === 'ready' && items.length === 0 && more !== 'error' && (
        <EmptyResults noun={noun} filtersOn={filtersOn} clearFilters={clearFilters} isCompact={isCompact} />
      )}

      {/* ── A later page failed: keep what's shown, offer Retry ── */}
      {status === 'ready' && items.length > 0 && more === 'error' && (
        <BrowseError
          text={offline ? 'You’re offline — couldn’t load more.' : `Couldn’t load more ${noun}.`}
          onRetry={showMore}
          isCompact={isCompact}
          compact
        />
      )}

      {/* ── Show more ── */}
      {canShowMore && items.length > 0 && more !== 'error' && (
        <ShowMore more={more} onShowMore={showMore} noun={noun} count={items.length} isCompact={isCompact} />
      )}

      {/* ── End of results ── */}
      {status === 'ready' && allDone && items.length > 0 && more !== 'error' && <EndOfResults />}

      <BackToTop targetRef={topRef} isCompact={isCompact} />
    </div>
  )
}
