// client/src/pages/Alfheim/BrowsePage.jsx
//
// Browse AniList by sort (Airing / Top Rated / Popular / Upcoming) with
// format, genre and year filters, all kept in the URL so Back and shared
// links restore them. One page is loaded at first; "Show more" loads the
// next (no automatic infinite scroll: it fired several AniList requests at
// once on load and ran into the rate limit). What's loaded is kept in
// sessionStorage, so Back from a title finds the same items and scroll spot.
//
// The pieces live in ./browse: the query and filters (browseConfig), page
// loading and the saved views (browseLoader, useBrowseView), the cards, the
// filter rows and what shows below the grid.
import { useRef, useMemo } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useIsCompact } from '../../hooks/useMediaQuery'
import { usePageTitle } from '../../hooks/usePageTitle'
import { C, FONT } from './theme'
import { RuneStone, KnotRule } from './ornaments'
import { ErrorNotice, BusyNote } from './feedback'
import { SORT_MODES, FORMAT_FILTERS, validSort, validFormat, validGenre, validYear } from './browse/browseConfig'
import { isOffline } from './browse/browseLoader'
import { useBrowseView } from './browse/useBrowseView'
import { AnimeCard, SkeletonCard } from './browse/AnimeCard'
import { BackToTop } from './browse/controls'
import BrowseFilters from './browse/BrowseFilters'
import BrowseEnd from './browse/BrowseEnd'

// ── Main ──────────────────────────────────────────────────────────────────────

export default function BrowsePage() {
  usePageTitle('Browse · Alfheim')
  // Sort and filters live in the URL (?browse=…&format=…&genre=…&year=…),
  // so Back and shared links restore them
  const [searchParams, setSearchParams] = useSearchParams()
  const sortMode     = validSort(searchParams.get('browse'))
  const formatFilter = validFormat(searchParams.get('format'))
  const genre        = validGenre(searchParams.get('genre'))
  const year         = validYear(searchParams.get('year'))
  const isCompact = useIsCompact()
  const tabsRef = useRef(null)

  const filters = useMemo(
    () => ({ sort: sortMode, format: formatFilter, genre, year }),
    [sortMode, formatFilter, genre, year],
  )

  // Default values are left out of the URL
  const setParams = patch => setSearchParams(prev => {
    const next = new URLSearchParams(prev)
    for (const [k, v] of Object.entries(patch)) {
      if (!v || (k === 'format' && v === 'all')) next.delete(k)
      else next.set(k, v)
    }
    return next
  }, { replace: true })
  const filtered = formatFilter !== 'all' || !!genre || !!year
  const clearFilters = () => setParams({ format: null, genre: null, year: null })

  const { st, loadMore, retryFirst } = useBrowseView(filters)

  const backToTop = () => {
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    window.scrollTo({ top: 0, behavior: reduced ? 'auto' : 'smooth' })
    // Keyboard users land on the sort tabs, not wherever focus was
    tabsRef.current?.querySelector('[aria-pressed="true"]')?.focus({ preventScroll: true })
  }

  const { items, status, more, exhausted } = st
  const loading      = status === 'loading'
  const error        = status === 'error'
  const count        = items.length
  const activeFilter = FORMAT_FILTERS.find(f => f.key === formatFilter)
  const activeColor  = activeFilter?.color || C.primary
  const activeMode   = SORT_MODES.find(m => m.key === sortMode) || SORT_MODES[0]
  const canLoadMore  = status === 'ready' && !exhausted

  return (
    <div className="alf-section" style={{ width: '100%', minWidth: 0 }}>
      <style>{`
        .alf-br-select option, .alf-br-select optgroup { color: ${C.text}; background: ${C.surface}; text-transform: none; letter-spacing: 0; font-family: system-ui, sans-serif; }
        .alf-br-select:hover { border-color: ${C.gold}aa !important; }
        .alf-br-more { transition: border-color .2s, background .2s, box-shadow .2s, transform .2s; }
        .alf-br-more:not(:disabled):hover { border-color: ${C.gold} !important; background: ${C.goldSoft} !important; box-shadow: 0 0 22px ${C.gold}33; }
        .alf-br-more:not(:disabled):active { transform: scale(.98); }
        .alf-br-top:hover { border-color: ${C.gold} !important; background: rgba(21,32,57,0.95) !important; }
        @media (prefers-reduced-motion: reduce) {
          .alf-br-more, .alf-br-top { transition: none !important; }
        }
      `}</style>

      <BrowseFilters
        tabsRef={tabsRef}
        sortMode={sortMode}
        formatFilter={formatFilter}
        genre={genre}
        year={year}
        filtered={filtered}
        setParams={setParams}
        clearFilters={clearFilters}
        isCompact={isCompact}
      />

      {/* ── Heading + count, over a knot rule ── */}
      <div style={{ marginBottom: isCompact ? 22 : 30 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: isCompact ? 8 : 14 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: isCompact ? 10 : 14, minWidth: 0 }}>
            <RuneStone rune={activeMode.rune} color={C.gold} size={isCompact ? 26 : 30} />
            <h2 style={{
              fontFamily: FONT.display, fontSize: isCompact ? 13 : 15, fontWeight: 700,
              letterSpacing: isCompact ? '0.16em' : '0.26em', color: C.text, margin: 0,
              textTransform: 'uppercase', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis',
            }}>{activeMode.label}</h2>
          </div>
          <div aria-live="polite" style={{
            display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap',
            fontSize: 11, color: C.textDim, fontFamily: FONT.display, letterSpacing: '0.1em',
          }}>
            {loading ? (
              <span style={{ fontFamily: FONT.story, fontStyle: 'italic', fontSize: 15, letterSpacing: 0, color: C.textMuted }}>Fetching realm…</span>
            ) : !error && (
              <>
                <span>Showing <span style={{ color: activeColor, fontWeight: 700 }}>{count.toLocaleString()}</span></span>
                {exhausted && count > 0 && (
                  <>
                    <span aria-hidden="true" style={{ width: 3, height: 3, borderRadius: '50%', background: C.textDim }} />
                    <span>all loaded</span>
                  </>
                )}
              </>
            )}
          </div>
        </div>
        <KnotRule color={C.gold} style={{ marginTop: 12 }} />
        <BusyNote active={loading || more === 'loading'} style={{ marginTop: 14 }} />
      </div>

      {/* ── Grid ── */}
      <div style={{
        display: 'grid',
        gridTemplateColumns: `repeat(auto-fill, minmax(${isCompact ? '100px' : '160px'}, 1fr))`,
        gap: isCompact ? '18px 10px' : '28px 18px',
        marginBottom: 32,
      }}>
        {loading
          ? Array.from({ length: isCompact ? 12 : 18 }).map((_, i) => <SkeletonCard key={i} />)
          : items.map(item => <AnimeCard key={item.id} item={item} isCompact={isCompact} />)
        }
      </div>

      {/* ── Failed before anything loaded ── */}
      {error && (
        <ErrorNotice
          message={isOffline()
            ? 'You’re offline, and these titles haven’t been saved on this device yet.'
            : 'AniList could not be reached. These titles did not load.'}
          onRetry={retryFirst}
          compact={isCompact}
        />
      )}

      <BrowseEnd
        status={status}
        count={count}
        exhausted={exhausted}
        more={more}
        canLoadMore={canLoadMore}
        filtered={filtered}
        clearFilters={clearFilters}
        loadMore={loadMore}
        isCompact={isCompact}
      />

      <BackToTop onTop={backToTop} />
    </div>
  )
}
