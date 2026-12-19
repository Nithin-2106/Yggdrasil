// client/src/pages/Alfheim/SearchPage.jsx
// The pieces live in ./search: the search itself (useAnimeSearch), the
// result cards, the search box, filter pills and "No results".
import { useMemo } from 'react'
import { useIsCompact } from '../../hooks/useMediaQuery'
import { usePageTitle } from '../../hooks/usePageTitle'
import { detectAnimeFormat } from '../../utils/anilistAnimeSearch'
import { C, FONT } from './theme'
import { ElvenStar, RuneStone, KnotRule } from './ornaments'
import { ErrorNotice, InlineError, BusyNote } from './feedback'
import { useRecentMenu } from './useRecentMenu'
import { PeopleResults, SearchDiscover } from './SearchExtras'
import { FILTERS, formatCounts } from './search/searchUtil'
import { useAnimeSearch } from './search/useAnimeSearch'
import { ResultCard, SkeletonCard } from './search/ResultCard'
import { SearchBar, FilterPill, EmptyResults } from './search/SearchParts'

// ── Main SearchPage ───────────────────────────────────────────────────────────
export default function SearchPage({ query: initialQuery, onSearch, recents }) {
  usePageTitle(initialQuery ? `Search: ${initialQuery} · Alfheim` : 'Search · Alfheim')
  const {
    query, setQuery, results, loading, searched, failed, activeFilter, setActiveFilter, more, runSearch, loadMore,
  } = useAnimeSearch(initialQuery, recents)
  const isCompact = useIsCompact()

  const filtered = useMemo(
    () => activeFilter === 'All'
      ? results
      : results.filter(item => detectAnimeFormat(item) === activeFilter),
    [results, activeFilter],
  )

  // Per-format counts for the filter pill chips
  const counts = useMemo(() => formatCounts(results), [results])

  // Push the query into the URL; useAnimeSearch runs the actual search.
  // Re-submitting the same query won't change the URL, so search directly.
  const submitSearch = (typed = query) => {
    const q = typed.trim()
    if (!q) return
    if (q === initialQuery || !onSearch) runSearch(q)
    else onSearch(q)
  }

  // Recent searches under the box while it's focused and empty
  const noRecents = { recent: [], remember() {}, forget() {}, clear() {} }
  const menu = useRecentMenu({ recents: recents || noRecents, query, onPick: q => { setQuery(q); submitSearch(q) } })

  const handleKeyDown = (e) => {
    if (menu.onKeyDown(e)) return
    if (e.key === 'Enter') submitSearch()
  }

  return (
    <div style={{ width: '100%', minWidth: 0 }}>
      {/* Search bar row */}
      <SearchBar
        menu={menu}
        query={query}
        onQuery={setQuery}
        onKeyDown={handleKeyDown}
        onSubmit={submitSearch}
        loading={loading}
        isCompact={isCompact}
      />

      {/* Characters and people matching the search */}
      {searched && more.query && <PeopleResults query={more.query} isCompact={isCompact} />}

      {/* Results header */}
      {searched && (
        <div className="alf-section" style={{ marginBottom: isCompact ? 16 : 20 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: isCompact ? 10 : 14, minWidth: 0 }}>
            <RuneStone rune="ᚲ" color={C.gold} size={isCompact ? 26 : 30} />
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
                {filtered.length}{more.hasNext ? '+' : ''} result{filtered.length !== 1 || more.hasNext ? 's' : ''}
              </span>
            )}
          </div>
          <KnotRule color={C.gold} style={{ marginTop: 12 }} />
          <BusyNote active={loading} style={{ marginTop: 14 }} />
        </div>
      )}

      {/* Filter pills — single scrollable line on mobile, wraps on desktop */}
      {searched && !loading && results.length > 0 && (
        <div
          role="group"
          aria-label="Filter by format"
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
      )}

      {/* Results grid */}
      <div style={{
        display: 'grid',
        gridTemplateColumns: `repeat(auto-fill, minmax(${isCompact ? 100 : 156}px, 1fr))`,
        gap: isCompact ? '18px 10px' : '28px 18px',
      }}>
        {loading && Array.from({ length: 12 }).map((_, i) => <SkeletonCard key={i} />)}

        {!loading && failed && (
          <ErrorNotice
            message="AniList could not be reached. The search did not go through."
            onRetry={() => runSearch(initialQuery || query)}
            compact={isCompact}
          />
        )}

        {!loading && searched && !failed && filtered.length === 0 && (
          <EmptyResults
            query={more.query || initialQuery}
            format={activeFilter !== 'All' && results.length > 0 ? (FILTERS.find(f => f.label === activeFilter)?.display || activeFilter) : null}
            hasNext={more.hasNext}
            isCompact={isCompact}
            onShowAll={() => setActiveFilter('All')}
          />
        )}

        {!loading && filtered.map((item, i) => (
          <ResultCard key={item.id} item={item} index={i} isCompact={isCompact} />
        ))}
      </div>

      {/* More pages of this search */}
      {!loading && !failed && results.length > 0 && more.hasNext && !more.failed && (
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 12, padding: isCompact ? '28px 0 8px' : '36px 0 8px' }}>
          <button
            type="button"
            onClick={loadMore}
            disabled={more.loading}
            aria-busy={more.loading || undefined}
            style={{
              display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 10,
              fontFamily: FONT.display, fontSize: 11, fontWeight: 600, letterSpacing: '0.22em', textTransform: 'uppercase',
              color: C.gold, background: 'rgba(242,207,126,0.06)',
              border: `1px solid ${C.borderGold}`, borderRadius: 999,
              padding: '0 26px', minHeight: 46, cursor: more.loading ? 'wait' : 'pointer',
              opacity: more.loading ? 0.7 : 1,
            }}
          >
            <span className={more.loading ? 'alf-busy-spin' : undefined} style={{ display: 'inline-flex' }}>
              <ElvenStar size={14} color={C.gold} strokeWidth={1.8} />
            </span>
            {more.loading ? 'Seeking more…' : 'Load more'}
          </button>
          <BusyNote active={more.loading} />
        </div>
      )}
      {!loading && more.failed && (
        <InlineError message="Couldn’t load more results from AniList." onRetry={loadMore} style={{ margin: '28px 0 0' }} />
      )}

      {/* Pre-search prompt */}
      {!searched && (
        <div className="alf-section" style={{
          display: 'flex', flexDirection: 'column',
          alignItems: 'center', justifyContent: 'center', textAlign: 'center',
          minHeight: '14vh', gap: 16, padding: '0 16px 28px',
        }}>
          <ElvenStar size={isCompact ? 44 : 56} color={C.gold} strokeWidth={1} style={{ opacity: 0.45 }} />
          <div style={{ fontFamily: FONT.display, fontSize: isCompact ? 11 : 12, fontWeight: 600, letterSpacing: isCompact ? '0.22em' : '0.3em', color: C.textMuted, textTransform: 'uppercase' }}>
            Search the realm of light elves
          </div>
          <KnotRule color={C.gold} style={{ width: 160, opacity: 0.4 }} />
        </div>
      )}
      {!searched && <SearchDiscover isCompact={isCompact} />}
    </div>
  )
}
