// client/src/pages/Midgard/SearchPage.jsx
// TMDB search for dramas or films, with origin filters, "Load more", and
// matching actors and directors. The pieces live in ./search/.
import { useIsCompact } from '../../hooks/useMediaQuery'
import { usePageTitle } from '../../hooks/usePageTitle'
import { useRecentMenu } from './useRecentMenu'
import { SearchPeople } from './SearchExtras'
import { FILTERS } from './search/searchShared'
import { useDramaSearch } from './search/useDramaSearch'
import { SkeletonCard, ResultCard } from './search/SearchCards'
import { EmptyResults, SearchError, LoadMore, SearchPrompt } from './search/SearchStates'
import SearchBar from './search/SearchBar'
import { ResultsHeader, FilterPills } from './search/ResultsHeader'

// ── Main SearchPage ───────────────────────────────────────────────────────────
// Midgard keys this component on the URL query (?q=), so a new query remounts
// it with fresh state; the URL is the source of truth for the active search.
export default function SearchPage({ query: initialQuery, onSearch, recent }) {
  const initialTerm = (initialQuery || '').trim()
  usePageTitle(initialTerm ? `Search: ${initialTerm} · Midgard` : 'Search · Midgard')
  const {
    kind, setKind, query, setQuery, submitSearch, runSearch,
    results, filtered, counts, loading, searched, failed, activeFilter, setActiveFilter,
    nextPage, moreLoading, moreFailed, loadMore,
  } = useDramaSearch({ initialQuery, onSearch, recent })
  const isCompact = useIsCompact()

  // Recent searches under the field while it's empty (picks keep the kind)
  const menu = useRecentMenu({
    recent: recent?.recent || [],
    query,
    onPick: q => { setQuery(q); submitSearch(q) },
  })

  const handleKeyDown = (e) => {
    menu.onInputKeyDown(e)
    if (e.key === 'Enter') submitSearch()
  }

  return (
    <div style={{ width: '100%', minWidth: 0 }}>
      {/* Search bar row */}
      <SearchBar
        menu={menu} query={query} setQuery={setQuery} onKeyDown={handleKeyDown}
        kind={kind} recent={recent} loading={loading} onSubmit={() => submitSearch()} isCompact={isCompact}
      />

      {/* Results header */}
      {searched && (
        <ResultsHeader count={filtered.length} loading={loading} failed={failed} kind={kind} setKind={setKind} isCompact={isCompact} />
      )}

      {/* Filter pills — single scrollable line on mobile, wraps on desktop */}
      {searched && !loading && results.length > 0 && (
        <FilterPills counts={counts} activeFilter={activeFilter} setActiveFilter={setActiveFilter} isCompact={isCompact} />
      )}

      {/* Actors and directors matching the search */}
      {searched && <SearchPeople query={searched} isCompact={isCompact} />}

      {/* Results grid */}
      <div style={{
        display: 'grid',
        gridTemplateColumns: `repeat(auto-fill, minmax(${isCompact ? 100 : 156}px, 1fr))`,
        gap: isCompact ? '18px 10px' : '28px 18px',
      }}>
        {loading && Array.from({ length: 12 }).map((_, i) => <SkeletonCard key={i} />)}

        {!loading && searched && failed && (
          <SearchError query={searched} onRetry={() => runSearch(searched)} isCompact={isCompact} />
        )}

        {!loading && searched && !failed && filtered.length === 0 && (
          <EmptyResults
            query={searched}
            filterLabel={results.length > 0 ? FILTERS.find(f => f.label === activeFilter)?.display : null}
            film={kind === 'movie'}
            isCompact={isCompact}
            onShowAll={() => setActiveFilter('All')}
            onSwitchKind={() => setKind(kind === 'movie' ? 'tv' : 'movie')}
          />
        )}

        {!loading && filtered.map((item, i) => (
          <ResultCard key={item.id} item={item} kind={kind} index={i} isCompact={isCompact} />
        ))}
      </div>

      {/* Load more: further TMDB pages until total_pages is reached */}
      {searched && !loading && !failed && results.length > 0 && (nextPage || moreFailed) && (
        <LoadMore onLoadMore={loadMore} moreLoading={moreLoading} moreFailed={moreFailed} isCompact={isCompact} />
      )}

      {/* Pre-search prompt, then what's trending and genre shortcuts */}
      {!searched && <SearchPrompt kind={kind} isCompact={isCompact} />}
    </div>
  )
}
