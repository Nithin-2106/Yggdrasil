// client/src/pages/Valhalla/MyList.jsx
// The reader's manga list: status tabs, filters, sort chain and smart
// lists (all kept in the URL), shown as a table, cards or covers. The
// pieces live in ./mylist/.
import { useState, useEffect, useMemo, useRef, useCallback } from 'react'
import { useLocation, useNavigationType } from 'react-router-dom'
import { useIsCompact, useMediaQuery } from '../../hooks/useMediaQuery'
import { usePageTitle } from '../../hooks/usePageTitle'
import { useAuth } from '../../context/AuthContext'
import { C } from './theme'
import { useUrlParams, pick } from './urlState'
import EntryModal from './EntryModal'
import { OfflineCopyNote } from './ui'
import { useMangaList, refreshMangaList, useListIsOfflineCopy } from './listCache'
import { SmartListBar } from '../../components/SmartLists'
import GapsDialog from '../../components/GapsDialog'
import { normaliseTag, hasTag } from '../../utils/tags'
import { matchesRules, useSmartLists } from '../../utils/smartLists'
import { openPickForMe } from '../../utils/globalUi'
import { entryMatchesQuery } from '../../utils/entryTitles'
import MyListToolbar from '../../components/MyListToolbar'
import { useSortChain, compareByChain } from '../../hooks/useSortChain'
import SortChainBar from '../../components/SortChainBar'
import { useLatestChapters } from './chaptersBehind'
import {
  STATUS_TABS, STATUS_CONFIG, ALL_TYPE_VALUES, SMART_STATUSES, SMART_FORMATS, COLUMNS, NARROW_QUERY,
  NARROW_COLUMNS, SORT_KEYS, DEFAULT_CHAIN, defaultDir, SORT_LABELS, sortDirLabel, sortValue, tieBreak,
  readListView, writeListView,
} from './mylist/listModel'
import FilterPopup from './mylist/FilterPopup'
import ListBody from './mylist/ListBody'
import MyListStyles from './mylist/MyListStyles'
import { useListGaps } from './mylist/useListGaps'
import './extras.css'

// ── Main MyList ───────────────────────────────────────────────────────────────
export default function MyList({ onNavigate, onDialogChange }) {
  usePageTitle('My List · Valhalla')
  const { user, loading: authLoading } = useAuth()
  // Shared with the Dashboard: the last copy shows at once and refreshes
  // in the background; the entry form keeps it up to date.
  const { manga, loading, error: loadError, retry: retryLoad } = useMangaList(user, authLoading)
  // Latest released chapters for Reading entries ("N behind"), cached
  const latest = useLatestChapters(manga)
  // Tab, title filter, sort and type filter live in the URL
  // (?tab=&find=&sort=&types=), so Back comes back to the same view.
  const [params, updateParams] = useUrlParams()
  const tabParam    = pick(params, 'tab', STATUS_TABS, 'All')
  // The text field keeps its own state (a URL update can land a frame
  // later, which would drop keystrokes) and mirrors it into the URL.
  const [searchQuery, setSearchText] = useState(() => params.get('find') || '')
  // A new visit from outside (the My List nav link, Back/Forward) brings its
  // own filter text; our own edits replace the entry, so they're skipped.
  const location = useLocation()
  const navType  = useNavigationType()
  const [seenKey, setSeenKey] = useState(location.key)
  if (seenKey !== location.key) {
    setSeenKey(location.key)
    const urlFind = params.get('find') || ''
    if (navType !== 'REPLACE' && urlFind !== searchQuery) setSearchText(urlFind)
  }
  // Multi-column sort: ?sort=type.asc,rating.desc (old ?sort=&dir= links
  // still work). The first column picked groups, the next sorts within it.
  const sort = useSortChain('valhalla', { validKeys: SORT_KEYS, defaultChain: DEFAULT_CHAIN, defaultDir })
  const { chain: sortChain, isDefault: sortIsDefault, toggle: toggleSort } = sort
  const offlineCopy = useListIsOfflineCopy(user)
  const typesParam  = params.get('types')
  const selectedTypes = useMemo(
    () => (typesParam == null ? ALL_TYPE_VALUES : typesParam.split(',').filter(t => ALL_TYPE_VALUES.includes(t))),
    [typesParam],
  )
  // A #tag filter (?tag=) and a smart list (?sl=) also live in the URL
  const tagFilter = normaliseTag(params.get('tag'))
  const smartId   = params.get('sl') || null
  const { lists: smartLists } = useSmartLists('manga', !!user)
  const activeSmart = smartId ? smartLists.find(l => l.id === smartId) || null : null
  // While a smart list is showing, the status tab counts as All
  const activeTab   = activeSmart ? 'All' : tabParam
  const setTagFilter = t => updateParams({ tag: normaliseTag(t) || null })
  // Picking a smart list shows all statuses; picking a status leaves the smart list
  const setSmart = id => updateParams({ sl: id || null, ...(id ? { tab: null } : {}) })
  const [gapsOpen, setGapsOpen] = useState(false)
  const setActiveTab = tab => updateParams({ tab: tab === 'All' ? null : tab, sl: null })
  const setSearch    = q => { setSearchText(q); updateParams({ find: q || null }) }
  const [filterOpen,    setFilterOpen]    = useState(false)
  const [editing,       setEditing]       = useState(null)
  const [listView, setListViewState] = useState(readListView)
  const setListView = v => { setListViewState(v); writeListView(v) }
  const filterBtnRef = useRef(null)
  const isCompact = useIsCompact()
  const narrow    = useMediaQuery(NARROW_QUERY)
  const columns   = narrow ? NARROW_COLUMNS : COLUMNS

  // The shell keeps this page mounted while the edit form is open, even if
  // the session ends underneath it, so unsaved edits aren't lost.
  const dialogChangeRef = useRef(onDialogChange)
  useEffect(() => { dialogChangeRef.current = onDialogChange })
  useEffect(() => { dialogChangeRef.current?.(!!editing) }, [editing])
  useEffect(() => () => dialogChangeRef.current?.(false), [])

  // The type filter lives in the Sort & filter sheet, open at every width
  const typesNarrowed = selectedTypes.length < ALL_TYPE_VALUES.length

  // Every filter but the status tab and smart list (picking a tab leaves the
  // smart list): the tab counts are what each tab would show
  const narrowedList = useMemo(() => {
    let list = manga
    if (tagFilter) list = list.filter(m => hasTag(m, tagFilter))
    if (typesNarrowed) list = list.filter(m => selectedTypes.includes(m.type))
    // The app-wide matcher: accents, punctuation and word order don't
    // matter, small typos are forgiven, initials work; every title the
    // entry stores counts
    if (searchQuery.trim()) list = list.filter(m => entryMatchesQuery(m, searchQuery))
    return list
  }, [manga, tagFilter, typesNarrowed, selectedTypes, searchQuery])

  const counts = useMemo(() => {
    const map = { All: narrowedList.length }
    STATUS_TABS.slice(1).forEach(s => { map[s] = narrowedList.filter(m => m.status === s).length })
    return map
  }, [narrowedList])

  const toggleType = (type) => {
    const next = selectedTypes.includes(type)
      ? selectedTypes.filter(t => t !== type)
      : ALL_TYPE_VALUES.filter(t => t === type || selectedTypes.includes(t))
    updateParams({ types: next.length === ALL_TYPE_VALUES.length ? null : (next.join(',') || 'none') })
  }

  // Edit form: changes land in the list in place (the form updates the
  // shared copy), without reloading it
  const openEdit  = useCallback((entry) => setEditing(entry), [])
  const closeEdit = useCallback(() => setEditing(null), [])
  const handleSaved = (saved) => {
    setEditing(null)
    if (!saved?._id && user) refreshMangaList(user).catch(() => {})
  }
  const handleDeleted = () => setEditing(null)

  const closeFilter = useCallback(() => {
    setFilterOpen(false)
  }, [])

  const filtered = useMemo(() => {
    let list = narrowedList

    if (activeSmart) list = list.filter(m => matchesRules(m, activeSmart.rules))
    else if (activeTab !== 'All') list = list.filter(m => m.status === activeTab)

    // Each level in turn; missing values (no score, not Reading for "Most
    // behind"…) go last at every level, whichever way it runs
    return [...list].sort(compareByChain(sortChain, (m, key) => sortValue(m, key, latest), tieBreak))
  }, [narrowedList, activeTab, activeSmart, sortChain, latest])

  const typeFilteredEmpty = typesNarrowed && manga.length > 0
  const emptyProps = {
    status: activeTab, searchQuery, typeFiltered: typeFilteredEmpty,
    listEmpty: manga.length === 0,
    tag: tagFilter, smartName: activeSmart?.name || '',
    onClearFilter:  () => setSearch(''),
    onClearTag:     () => setTagFilter(null),
    onClearSmart:   () => setSmart(null),
    onShowAllTypes: () => updateParams({ types: null }),
    onShowAll:      () => setActiveTab('All'),
  }

  // "Pick for me" opens the app-wide picker (preset to manga), on Plan to
  // Read or All, when there is something planned to pick from
  const hasPlanned = useMemo(() => manga.some(m => m.status === 'Plan to Read'), [manga])
  const showPick = !loading && !loadError && (activeTab === 'All' || activeTab === 'Plan to Read') && hasPlanned
  // "Find gaps": sequels not added, skipped parts, totals that changed
  const showGaps = !!user && !loading && !loadError && manga.length > 0

  const { addGap, fixGapTotal, gapNodeHref, gapEntryHref } = useListGaps(user)
  const closeGaps    = useCallback(() => setGapsOpen(false), [])

  const filterLit = typesNarrowed || !sortIsDefault

  const tabs = STATUS_TABS.map(tab => ({
    key: tab, label: tab, count: counts[tab] || 0,
    color: STATUS_CONFIG[tab].color, rune: STATUS_CONFIG[tab].rune,
  }))
  const listReady = !loading && !loadError && manga.length > 0

  return (
    <div style={{ minWidth: 0 }}>
      <MyListStyles />

      {/* ── Controls: tabs · filter + tools · smart lists · sort order ── */}
      <div className="val-section">
        <MyListToolbar
          theme={C}
          tabs={tabs}
          activeTab={activeTab}
          onTab={setActiveTab}
          search={searchQuery}
          onSearch={setSearch}
          sort={{ onOpen: () => setFilterOpen(true), open: filterOpen, lit: filterLit, label: 'Sort & filter' }}
          sortRef={filterBtnRef}
          view={listView === 'grid' ? 'grid' : 'list'}
          onView={v => setListView(v === 'grid' ? 'grid' : 'table')}
          pick={showPick ? { onClick: () => openPickForMe({ realm: 'manga' }) } : null}
          gaps={showGaps ? { onClick: () => setGapsOpen(true), open: gapsOpen, title: 'Sequels you haven’t added, parts you skipped and chapter totals that changed' } : null}
          smart={user ? (
            <SmartListBar
              realm="manga"
              theme={C}
              entries={manga}
              statuses={SMART_STATUSES}
              formats={SMART_FORMATS}
              unit="ch"
              activeId={activeSmart ? activeSmart.id : null}
              onSelect={setSmart}
              enabled={!!user}
            />
          ) : null}
          tag={tagFilter || null}
          onClearTag={() => setTagFilter(null)}
          chain={listReady ? (
            <SortChainBar
              chain={sortChain}
              labels={SORT_LABELS}
              dirLabel={sortDirLabel}
              onFlip={sort.toggle}
              onRemove={sort.remove}
              onReset={sort.reset}
              isDefault={sortIsDefault}
              accent={C.gold}
              ink={C.textMuted}
              hint={!isCompact && listView !== 'grid'}
            />
          ) : null}
          note={offlineCopy && !loading ? <OfflineCopyNote /> : null}
          count={loadError ? null : { loading, n: filtered.length }}
        />
      </div>

      {/* List / Table / Covers */}
      <ListBody
        loading={loading} loadError={loadError} retryLoad={retryLoad}
        listView={listView} filtered={filtered} emptyProps={emptyProps}
        isCompact={isCompact} narrow={narrow} columns={columns}
        sortChain={sortChain} toggleSort={toggleSort} latest={latest}
        onNavigate={onNavigate} openEdit={openEdit} setTagFilter={setTagFilter}
      />

      {filterOpen && (
        <FilterPopup
          sort={sort}
          selectedTypes={selectedTypes}
          onToggleType={toggleType}
          onClose={closeFilter}
          isCompact={isCompact}
        />
      )}

      {gapsOpen && (
        <GapsDialog
          realm="manga"
          theme={C}
          entries={manga}
          nodeHref={gapNodeHref}
          entryHref={gapEntryHref}
          onAdd={addGap}
          onFixTotal={fixGapTotal}
          unit="chapters"
          plan="Plan to Read"
          onClose={closeGaps}
        />
      )}

      {editing && (
        <EntryModal
          key={editing._id}
          mangaData={null}
          existingEntry={editing}
          onClose={closeEdit}
          onSaved={handleSaved}
          onDeleted={handleDeleted}
          isCompact={isCompact}
        />
      )}
    </div>
  )
}
