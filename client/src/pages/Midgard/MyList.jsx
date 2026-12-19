// client/src/pages/Midgard/MyList.jsx
// The realm's list: status tabs, filters and sort over a table (cards on
// phones) or a cover grid. The pieces live in ./mylist/.
import { useState, useEffect, useMemo, useRef, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import { useIsCompact, useMediaQuery } from '../../hooks/useMediaQuery'
import { C } from './theme'
import EntryModal from './EntryModal'
import { STATUSES, infoPath, MID_NAV, kindOf } from './entryShared'
import { usePageTitle } from '../../hooks/usePageTitle'
import { useMyList } from './myListStore'
import SortChainBar from '../../components/SortChainBar'
import { SmartListBar } from '../../components/SmartLists'
import GapsDialog from '../../components/GapsDialog'
import { openPickForMe } from '../../utils/globalUi'
import MyListToolbar from '../../components/MyListToolbar'
import ListGrid from './ListGrid'
import { useListView } from './listView'
import {
  SMART_FORMATS, STATUS_TABS, STATUS_CONFIG, SORT_LABELS,
  COLUMNS, NARROW_COLUMNS, NARROW_QUERY, dirLabel,
} from './mylist/listConfig'
import { useListFilters } from './mylist/useListFilters'
import { useDramaGaps } from './mylist/useDramaGaps'
import MyListStyles from './mylist/MyListStyles'
import { ListLoading, ListError, OfflineNote } from './mylist/ListStates'
import { EmptyNotice } from './mylist/EmptyNotice'
import { MobileDramaCard } from './mylist/DramaRows'
import DramaTable from './mylist/DramaTable'
import FilterPopup from './mylist/FilterPopup'

// ── Main MyList ───────────────────────────────────────────────────────────────
// `onModalChange(open)` tells the shell an edit is open, so it can keep this
// page mounted if the session ends mid-edit.
export default function MyList({ onModalChange }) {
  usePageTitle('My List · Midgard')
  const navigate = useNavigate()
  // Plain click on a linked desktop row (outside its title link)
  const openInfo = useCallback(d => navigate(infoPath(d.tmdbId, kindOf(d)), { state: MID_NAV }), [navigate])
  // The realm's shared list (fetched once by the Midgard shell)
  const myList  = useMyList()
  const dramas  = myList.entries
  const loading = myList.loading
  const loadError = myList.error
  const [filterOpen, setFilterOpen]               = useState(false)

  const {
    sort, sortChain, sortIsDefault,
    effectiveTab, setActiveTab,
    searchQuery, setSearch,
    tagFilter, setTagFilter,
    activeSmart, selectSmart,
    selectedCountries, countryFiltered, toggleCountry, updateParams,
    counts, filtered, narrowed,
  } = useListFilters(dramas, myList.signedIn)
  const filterBtnRef = useRef(null)
  const isCompact = useIsCompact()
  const narrow    = useMediaQuery(NARROW_QUERY)
  const columns   = narrow ? NARROW_COLUMNS : COLUMNS
  // Table (cards on phones) or cover grid, remembered on this device
  const [listView, setListView] = useListView()

  // Entry being edited in the modal (opened from a row's Edit button, or by
  // clicking a row that has no TMDB link). The modal updates the shared list
  // itself on save and delete (a delete offers Undo).
  const [editing, setEditing] = useState(null)
  const closeEdit = useCallback(() => setEditing(null), [])
  const editOpen = !!editing
  useEffect(() => { onModalChange?.(editOpen) }, [editOpen, onModalChange])
  useEffect(() => () => onModalChange?.(false), [onModalChange])
  const handleSaved = () => setEditing(null)
  const handleDeleted = () => setEditing(null)
  const retryLoad = myList.retry

  // A column already in the chain flips; a new one becomes the next level
  // (the first click replaces the default "newest added" order)
  const handleSort = sort.toggle

  // Closing the sheet hands focus back to the button that opened it
  const closeFilter = useCallback(() => {
    setFilterOpen(false)
    filterBtnRef.current?.focus()
  }, [])

  // "Pick one for me" opens the app-wide picker, preset to dramas; offered
  // on All and Plan to Watch while something is planned
  const hasPlanned = useMemo(() => dramas.some(d => d.status === 'Plan to Watch'), [dramas])
  const listShown = !loading && !loadError
  const canPick = listShown && (effectiveTab === 'All' || effectiveTab === 'Plan to Watch') && hasPlanned
  const emptyProps = {
    status: effectiveTab, searchQuery, countryFiltered, narrowed, tag: tagFilter, smart: !!activeSmart, total: dramas.length,
    onClearFilter: () => setSearch(''),
    onClearTag: () => setTagFilter(null),
    onClearSmart: () => selectSmart(null),
    onShowAllCountries: () => updateParams({ countries: null }),
    onShowAll: () => setActiveTab('All'),
  }

  const gaps = useDramaGaps(dramas, myList)

  // The mobile sheet button lights up when the view differs from the default
  const tuned = countryFiltered || !sortIsDefault

  const tabs = STATUS_TABS.map(tab => ({
    key: tab, label: tab, count: counts[tab] || 0,
    color: STATUS_CONFIG[tab].color, rune: STATUS_CONFIG[tab].rune,
  }))

  return (
    <div style={{ minWidth: 0 }}>
      <MyListStyles />

      {/* ── Controls: tabs · filter + tools · smart lists · sort order ── */}
      <div className="mid-section">
        <MyListToolbar
          theme={C}
          tabs={tabs}
          activeTab={effectiveTab}
          onTab={setActiveTab}
          search={searchQuery}
          onSearch={setSearch}
          sort={{ onOpen: () => setFilterOpen(true), open: filterOpen, lit: tuned, label: 'Sort & filter' }}
          sortRef={filterBtnRef}
          view={listView === 'grid' ? 'grid' : 'list'}
          onView={v => setListView(v === 'grid' ? 'grid' : 'table')}
          pick={canPick ? { onClick: () => openPickForMe({ realm: 'drama' }) } : null}
          gaps={listShown && dramas.length > 0
            ? { onClick: () => gaps.setGapsOpen(true), open: gaps.gapsOpen, title: 'Sequels you haven’t added, films you skipped and episode counts that changed' }
            : null}
          gapsRef={gaps.gapsBtnRef}
          smart={myList.signedIn && listShown ? (
            <SmartListBar
              realm="drama"
              theme={C}
              entries={dramas}
              statuses={STATUSES}
              formats={SMART_FORMATS}
              unit="eps"
              activeId={activeSmart ? activeSmart.id : null}
              onSelect={selectSmart}
              enabled={myList.signedIn}
            />
          ) : null}
          tag={tagFilter || null}
          onClearTag={() => setTagFilter(null)}
          chain={listShown && dramas.length > 0 ? (
            <SortChainBar
              chain={sortChain}
              labels={SORT_LABELS}
              dirLabel={dirLabel}
              onFlip={sort.toggle}
              onRemove={sort.remove}
              onReset={sort.reset}
              isDefault={sortIsDefault}
              accent={C.gold}
              ink={C.textMuted}
              hint={!isCompact && listView !== 'grid'}
            />
          ) : null}
          note={myList.offlineCopy && !loading && !loadError ? <OfflineNote /> : null}
          count={loadError ? null : { loading, n: filtered.length }}
        />
      </div>

      {/* List / Table */}
      {loading ? (
        <ListLoading />
      ) : loadError ? (
        <ListError onRetry={retryLoad} isCompact={isCompact} />
      ) : listView === 'grid' ? (
        filtered.length === 0 ? (
          <div style={{ marginTop: 14 }}><EmptyNotice {...emptyProps} compact /></div>
        ) : (
          <ListGrid entries={filtered} onEdit={setEditing} onTag={setTagFilter} isCompact={isCompact} />
        )
      ) : isCompact ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 14 }}>
          {filtered.length === 0 ? (
            <EmptyNotice {...emptyProps} compact />
          ) : (
            filtered.map(drama => (
              <MobileDramaCard key={drama._id} drama={drama} onEdit={setEditing} onTag={setTagFilter} />
            ))
          )}
        </div>
      ) : (
        <DramaTable
          columns={columns} chain={sortChain} onSort={handleSort}
          entries={filtered} emptyProps={emptyProps}
          onOpen={openInfo} onEdit={setEditing} onTag={setTagFilter} narrow={narrow}
        />
      )}

      {filterOpen && (
        <FilterPopup
          chain={sortChain}
          isDefault={sortIsDefault}
          onSort={handleSort}
          onReset={sort.reset}
          selectedCountries={selectedCountries}
          onToggleCountry={toggleCountry}
          onClose={closeFilter}
          isCompact={isCompact}
        />
      )}

      {gaps.gapsOpen && (
        <GapsDialog
          realm="drama"
          theme={C}
          entries={dramas}
          run={gaps.runGaps}
          nodeHref={gaps.gapNodeHref}
          entryHref={gaps.gapEntryHref}
          onAdd={gaps.addGap}
          onFixTotal={gaps.fixTotal}
          unit="episodes"
          plan="Plan to Watch"
          onClose={gaps.closeGaps}
        />
      )}

      {editing && (
        <EntryModal
          key={editing._id}
          tmdbData={null}
          existingEntry={myList.resolve(editing)}
          onClose={closeEdit}
          onSaved={handleSaved}
          onDeleted={handleDeleted}
          isCompact={isCompact}
        />
      )}
    </div>
  )
}
