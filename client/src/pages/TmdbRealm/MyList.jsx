// The realm's list: status tabs, filters and sort over a table (cards on
// phones) or a cover grid. The pieces live in ./mylist/.
import { useState, useEffect, useMemo, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import { useIsCompact, useMediaQuery } from '../../hooks/useMediaQuery'
import { RuneStone, KnotRule } from './ornaments'
import EntryModal from './EntryModal'
import { STATUSES, infoPath, kindOf } from './entryShared'
import { usePageTitle } from '../../hooks/usePageTitle'
import { useStableCallback } from '../../hooks/useStableCallback'
import { useGrowingList } from '../../hooks/useGrowingList'
import { useMyList } from './myListStore'
import { SmartListBar } from '../../components/SmartLists'
import GapsDialog from '../../components/GapsDialog'
import { openPickForMe } from '../../utils/globalUi'
import MyListToolbar from '../../components/MyListToolbar'
import SortFilterSheet from '../../components/SortFilterSheet'
import { WEEK_LABEL } from '../../utils/listFilters'
import ListGrid from './ListGrid'
import { useListView } from './listView'
import { STATUS_TABS, dirLabel, defaultDir, NARROW_QUERY } from './mylist/listConfig'
import { useListFilters } from './mylist/useListFilters'
import { useDramaGaps } from './mylist/useDramaGaps'
import MyListStyles from './mylist/MyListStyles'
import { ListLoading, ListError, OfflineNote } from './mylist/ListStates'
import { EmptyNotice } from './mylist/EmptyNotice'
import { MobileDramaCard } from './mylist/DramaRows'
import DramaTable from './mylist/DramaTable'
import { useRealm } from './realmContext'
import { FONT } from './fonts'

// ── Main MyList ───────────────────────────────────────────────────────────────
// `onModalChange(open)` tells the shell an edit is open, so it can keep this
// page mounted if the session ends mid-edit.
export default function MyList({ onModalChange }) {
  const { slug, C, Filigree, name, key: realmKey, words } = useRealm()
  const { SMART_FORMATS, STATUS_CONFIG, TYPE_FILTERS, SORT_OPTIONS, COLUMNS, NARROW_COLUMNS } = useRealm().list
  usePageTitle(`My List · ${name}`)
  const navigate = useNavigate()
  // Plain click on a linked desktop row (outside its title link)
  const openInfo = useStableCallback(d => navigate(infoPath(d.tmdbId, kindOf(d))))
  // The realm's shared list (fetched once by RealmApp)
  const myList  = useMyList()
  const dramas  = myList.entries
  const loading = myList.loading
  const loadError = myList.error
  const { freshen } = myList
  useEffect(() => { freshen() }, [freshen])
  const [filterOpen, setFilterOpen]               = useState(false)

  const {
    sort, sortChain, sortIsDefault,
    effectiveTab, setActiveTab,
    searchQuery, setSearch,
    tagFilter, setTagFilter,
    activeSmart, selectSmart,
    selectedTypes, typesNarrowed, toggleType, weekOnly, updateParams,
    counts, filtered, narrowed,
  } = useListFilters(dramas, myList.signedIn)
  const isCompact = useIsCompact()
  const narrow    = useMediaQuery(NARROW_QUERY)
  const columns   = narrow ? NARROW_COLUMNS : COLUMNS
  // Table (cards on phones) or cover grid, remembered on this device
  const [listView, setListView] = useListView(slug)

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

  const handleSort = sort.toggle

  const closeFilter = useCallback(() => setFilterOpen(false), [])

  // "Pick one for me" opens the app-wide picker, preset to dramas; offered
  // on All and Plan to Watch while something is planned
  const hasPlanned = useMemo(() => dramas.some(d => d.status === 'Plan to Watch'), [dramas])
  const listShown = !loading && !loadError
  const shown = useGrowingList(filtered)
  const canPick = listShown && (effectiveTab === 'All' || effectiveTab === 'Plan to Watch') && hasPlanned
  const emptyProps = {
    status: effectiveTab, searchQuery, typesNarrowed, narrowed, tag: tagFilter, smart: !!activeSmart, weekOnly, total: dramas.length,
    onClearFilter: () => setSearch(''),
    onClearTag: () => setTagFilter(null),
    onClearSmart: () => selectSmart(null),
    onShowAllTypes: () => updateParams({ types: null }),
    onShowAll: () => setActiveTab('All'),
  }

  const gaps = useDramaGaps(dramas, myList)

  // The Sort & filter button lights up when the view differs from the default
  const tuned = typesNarrowed || !sortIsDefault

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
          sort={{ onOpen: () => setFilterOpen(true), open: filterOpen, lit: tuned }}
          view={listView === 'grid' ? 'grid' : 'list'}
          onView={v => setListView(v === 'grid' ? 'grid' : 'table')}
          pick={canPick ? { onClick: () => openPickForMe({ realm: realmKey }) } : null}
          gaps={listShown && dramas.length > 0
            ? { onClick: () => gaps.setGapsOpen(true), open: gaps.gapsOpen, title: `Sequels you haven’t added, ${words.films} you skipped and episode counts that changed` }
            : null}
          gapsRef={gaps.gapsBtnRef}
          smart={myList.signedIn && listShown ? (
            <SmartListBar
              realm={realmKey}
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
          week={weekOnly ? { label: WEEK_LABEL, onClear: () => setActiveTab('All') } : null}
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
          <ListGrid entries={shown} onEdit={setEditing} onTag={setTagFilter} isCompact={isCompact} />
        )
      ) : isCompact ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 14 }}>
          {filtered.length === 0 ? (
            <EmptyNotice {...emptyProps} compact />
          ) : (
            shown.map(drama => (
              <MobileDramaCard key={drama._id} drama={drama} onEdit={setEditing} onTag={setTagFilter} />
            ))
          )}
        </div>
      ) : (
        <DramaTable
          columns={columns} chain={sortChain} onSort={handleSort}
          entries={shown} emptyProps={emptyProps}
          onOpen={openInfo} onEdit={setEditing} onTag={setTagFilter} narrow={narrow}
        />
      )}

      {filterOpen && (
        <SortFilterSheet
          theme={{ C, FONT }}
          ornaments={{ Filigree, RuneStone, KnotRule }}
          sort={sort}
          options={SORT_OPTIONS} dirLabel={dirLabel} defaultDir={defaultDir}
          types={TYPE_FILTERS} selected={selectedTypes} onToggleType={toggleType}
          onClose={closeFilter}
          isCompact={isCompact}
        />
      )}

      {gaps.gapsOpen && (
        <GapsDialog
          realm={realmKey}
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
