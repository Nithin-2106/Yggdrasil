// client/src/pages/Valhalla/SearchPage.jsx
// Search AniList for manga, manhwa and manhua, with a type filter, an 18+
// switch and "Load more". The parts live in ./search/.
import { useState } from 'react'
import { useIsCompact } from '../../hooks/useMediaQuery'
import { usePageTitle } from '../../hooks/usePageTitle'
import { C, FONT } from './theme'
import { ShieldEmblem, RuneStone, KnotRule } from './ornaments'
import { ErrorNotice, AniListBusyNote } from './StatusNotes'
import { useAuth } from '../../context/AuthContext'
import { useMangaList } from './listCache'
import { PeopleResults, SearchStart } from './SearchExtras'
import { FILTERS, NO_RECENT } from './search/searchModel'
import { AdultToggle, SkeletonCard, FilterPill } from './search/searchUi'
import ResultCard from './search/ResultCard'
import EmptyResults from './search/EmptyResults'
import SearchBar from './search/SearchBar'
import { useMangaSearch } from './search/useMangaSearch'

export default function SearchPage({ query: initialQuery, onSearch, recentSearches = NO_RECENT }) {
  // The reader's list, for the "in my list" chips and the ⋯ menus
  const { user, loading: authLoading } = useAuth()
  useMangaList(user, authLoading)
  const [query, setQuery]               = useState(initialQuery || '')
  const [prevInitial, setPrevInitial]   = useState(initialQuery)
  const isCompact = useIsCompact()
  const {
    results, failed, loading, hasNext, loadingMore, moreFailed, includeAdult, searched, searchedTerm,
    activeFilter, filtered, counts, chooseFilter, runSearch, loadMore, submitSearch, toggleAdult,
  } = useMangaSearch({ initialQuery, onSearch, recentSearches })

  usePageTitle(initialQuery ? `Search: ${initialQuery} · Valhalla` : 'Search · Valhalla')

  // Keep the input in sync when the URL query changes (navbar search, Back/Forward)
  if (initialQuery !== prevInitial) {
    setPrevInitial(initialQuery)
    setQuery(initialQuery || '')
  }

  return (
    <div style={{ width: '100%', minWidth: 0 }}>
      {/* Search bar row */}
      <SearchBar
        query={query} setQuery={setQuery} submitSearch={submitSearch}
        recentSearches={recentSearches} loading={loading} isCompact={isCompact}
      />

      {/* 18+ toggle — off by default, remembered on this device */}
      <div className="val-section" style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap', margin: isCompact ? '-14px 0 24px' : '-18px 0 30px' }}>
        <AdultToggle on={includeAdult} onChange={toggleAdult} isCompact={isCompact} />
        {!includeAdult && (
          <span style={{ fontFamily: FONT.story, fontStyle: 'italic', fontSize: 15, color: C.textDim, minWidth: 0 }}>
            18+ titles are hidden while this is off.
          </span>
        )}
      </div>

      {loading && <AniListBusyNote style={{ marginBottom: 18 }} />}

      {/* Characters and people with this name */}
      {searched && searchedTerm && <PeopleResults query={searchedTerm} isCompact={isCompact} />}

      {/* Results header */}
      {searched && (
        <div className="val-section" style={{ marginBottom: isCompact ? 16 : 20 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: isCompact ? 10 : 14, minWidth: 0 }}>
            <RuneStone rune="ᛏ" color={C.gold} size={isCompact ? 26 : 30} />
            <h2 style={{
              fontFamily: FONT.display, fontSize: isCompact ? 13 : 15, fontWeight: 700,
              letterSpacing: isCompact ? '0.16em' : '0.26em', color: C.text, margin: 0,
              textTransform: 'uppercase', whiteSpace: 'nowrap',
            }}>Sagas Found</h2>
            {!loading && !failed && (
              <span aria-live="polite" style={{
                fontSize: 11, color: C.primary, fontFamily: FONT.display, fontWeight: 600,
                border: `1px solid ${C.primary}44`, padding: '2px 9px', borderRadius: 999, background: C.primarySoft,
                whiteSpace: 'nowrap',
              }}>
                {filtered.length} result{filtered.length !== 1 ? 's' : ''}
              </span>
            )}
          </div>
          <KnotRule color={C.gold} style={{ marginTop: 12 }} />
        </div>
      )}

      {/* Filter pills — single scrollable line on mobile, wraps on desktop */}
      {searched && !loading && !failed && results.length > 0 && (
        <div
          role="group"
          aria-label="Filter by type"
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
              onClick={() => chooseFilter(f.label)}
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

        {!loading && searched && failed && (
          <ErrorNotice
            message="The search couldn't reach AniList. Check your connection and try again."
            onRetry={() => runSearch(searchedTerm)}
            style={{ gridColumn: '1 / -1' }}
          />
        )}

        {!loading && searched && !failed && filtered.length === 0 && (
          <EmptyResults query={searchedTerm} isCompact={isCompact} filter={results.length > 0 ? activeFilter : 'All'} hasMore={hasNext} onShowAll={() => chooseFilter('All')} />
        )}

        {!loading && filtered.map((item, i) => (
          <ResultCard key={item.id} item={item} index={i} isCompact={isCompact} />
        ))}
      </div>

      {/* More results from AniList, one page at a time */}
      {searched && !loading && !failed && hasNext && (
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 14, margin: isCompact ? '30px 0 8px' : '40px 0 8px' }}>
          {loadingMore && <AniListBusyNote />}
          {moreFailed && !loadingMore ? (
            <ErrorNotice compact message="Couldn't load more results." onRetry={loadMore} style={{ width: '100%', maxWidth: 520, boxSizing: 'border-box' }} />
          ) : (
            <button
              type="button"
              onClick={loadMore}
              disabled={loadingMore}
              aria-busy={loadingMore || undefined}
              style={{
                display: 'inline-flex', alignItems: 'center', gap: 10,
                fontFamily: FONT.display, fontSize: 11, fontWeight: 600, letterSpacing: '0.2em', textTransform: 'uppercase',
                color: C.gold, background: C.goldSoft,
                border: `1px solid ${C.borderGold}`, borderRadius: 999,
                padding: '0 26px', minHeight: 44,
                cursor: loadingMore ? 'wait' : 'pointer', opacity: loadingMore ? 0.65 : 1,
              }}
            >
              <ShieldEmblem size={13} color={C.gold} strokeWidth={2} />
              {loadingMore ? 'Seeking more…' : 'Load more'}
            </button>
          )}
        </div>
      )}

      {/* Pre-search prompt */}
      {!searched && (
        <div className="val-section" style={{
          display: 'flex', flexDirection: 'column',
          alignItems: 'center', justifyContent: 'center', textAlign: 'center',
          minHeight: '14vh', gap: 16, padding: '0 16px', marginBottom: isCompact ? 28 : 40,
        }}>
          <ShieldEmblem size={isCompact ? 44 : 56} color={C.gold} strokeWidth={1} style={{ opacity: 0.45 }} />
          <div style={{ fontFamily: FONT.display, fontSize: isCompact ? 11 : 12, fontWeight: 600, letterSpacing: isCompact ? '0.22em' : '0.3em', color: C.textMuted, textTransform: 'uppercase' }}>
            Search the hall of the chosen
          </div>
          <KnotRule color={C.gold} style={{ width: 160, opacity: 0.4 }} />
        </div>
      )}
      {!searched && <SearchStart isCompact={isCompact} />}
    </div>
  )
}
