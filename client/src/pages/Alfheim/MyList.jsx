// client/src/pages/Alfheim/MyList.jsx
// The page puts together pieces from ./mylist: config and sort helpers
// (listConfig), URL state (useListParams), table rows and phone cards (rows)
// and the empty / loading / error states.
import { useState, useEffect, useMemo, useCallback, useDeferredValue } from 'react'
import { useStableCallback } from '../../hooks/useStableCallback'
import { useGrowingList } from '../../hooks/useGrowingList'
import { useIsCompact, useMediaQuery } from '../../hooks/useMediaQuery'
import { usePageTitle } from '../../hooks/usePageTitle'
import { C, FONT } from './theme'
import { Filigree, RuneStone, KnotRule } from './ornaments'
import EntryModal from './EntryModal'
import { useAnimeList } from './listStore'
import { OfflineNote } from './SyncMarker'
import { useSortChain, compareByChain } from '../../hooks/useSortChain'
import { SmartListBar } from '../../components/SmartLists'
import GapsDialog from '../../components/GapsDialog'
import { infoHref, entryHref } from '../../components/featureTheme'
import { hasTag } from '../../utils/tags'
import { matchesRules } from '../../utils/smartLists'
import { openPickForMe } from '../../utils/globalUi'
import { entryMatchesQuery } from '../../utils/entryTitles'
import { SortHeaderCell } from '../../components/SortControls'
import MyListToolbar from '../../components/MyListToolbar'
import SortFilterSheet from '../../components/SortFilterSheet'
import { WEEK_STATUSES, WEEK_LABEL } from '../../utils/listFilters'
import { ListGrid } from './MyListGrid'
import {
  VIEW_KEY, readView, FORMATS, TYPE_FILTERS, STATUS_TABS, STATUS_CONFIG, defaultDir, dirLabel, SORT_KEYS, SORT_OPTIONS,
  DEFAULT_CHAIN, sortValue, tieBreak, COLUMNS, NARROW_QUERY, NARROW_COLUMNS, tableMinWidth, glass,
} from './mylist/listConfig'
import { useListParams } from './mylist/useListParams'
import { addGap, fixGapTotal } from './mylist/gapActions'
import { AnimeRow, MobileAnimeCard } from './mylist/rows'
import { EmptyNotice, EmptyState, ListLoading, ListLoadError } from './mylist/ListStates'
import MyListStyles from './mylist/MyListStyles'

// ── Empty / error states ─────────────────────────────────────────────────────
const EMPTY_TAB = {
  'Watching':      'Nothing being watched right now',
  'Completed':     'Nothing completed yet',
  'Plan to Watch': 'Nothing planned yet',
  'On Hold':       'Nothing On Hold',
  'Dropped':       'Nothing dropped',
}

// What to say, and the one thing to do about it:
// an empty list → the Archive; a filter with no match → clear it;
// an empty status tab → back to All
function emptyHint({ total, status, searchQuery, tag, smartList, typesNarrowed, weekOnly, onArchive, onClearFilter, onShowAll, onClearTag, onClearSmart, onShowAllTypes }) {
  if (!total) return { rune: 'ᚨ', text: 'Your list is empty — find an anime in the Archive to begin your chronicle', action: 'Open the Archive', onAction: onArchive }
  if (searchQuery.trim() && (tag || smartList)) return { rune: 'ᚲ', text: <>No titles match <span style={{ color: C.primary }}>“{searchQuery.trim()}”</span> here</>, action: 'Clear filter', onAction: onClearFilter }
  if (tag) return { rune: 'ᛏ', color: C.primary, text: <>Nothing tagged <span style={{ color: C.primary }}>#{tag}</span>{smartList ? ` in ${smartList.name}` : status !== 'All' ? ` in ${status}` : ''}</>, action: 'Clear tag', onAction: onClearTag }
  if (smartList) return { rune: 'ᛊ', text: <>Nothing in <span style={{ color: C.gold }}>{smartList.name}</span> yet</>, action: 'Clear smart list', onAction: onClearSmart }
  if (searchQuery.trim()) return { rune: 'ᚲ', text: <>No titles match <span style={{ color: C.primary }}>“{searchQuery.trim()}”</span>{status !== 'All' ? ` in ${status}` : ''}</>, action: 'Clear filter', onAction: onClearFilter }
  if (typesNarrowed) return { rune: 'ᚱ', text: 'No titles match the selected types', action: 'Show all types', onAction: onShowAllTypes }
  if (weekOnly) return { rune: 'ᛃ', text: 'Nothing being watched or planned right now', action: 'Show all', onAction: onShowAll }
  return { rune: STATUS_CONFIG[status]?.rune || 'ᚨ', color: STATUS_CONFIG[status]?.color, text: EMPTY_TAB[status] || 'Nothing here yet', action: 'Show all', onAction: onShowAll }
}

// ── Main MyList ───────────────────────────────────────────────────────────────
export default function MyList({ onNavigate, onEditingChange }) {
  usePageTitle('My List · Alfheim')
  // The realm's shared copy of the list: quick status changes, adds and
  // removals made anywhere in Alfheim show up here at once
  const list      = useAnimeList({ fresh: true })
  const anime     = list.entries
  const loading   = list.status === 'loading'
  const loadError = list.status === 'error'
  // Tab, tag, smart list and title filter live in the URL (useListParams);
  // the sort chain too (useSortChain)
  const {
    activeTab, activeTag, activeSmart, searchQuery, weekOnly, selectedTypes,
    setSearch, setActiveTab, selectSmart, setTag, clearFilter, toggleType, showAllTypes,
  } = useListParams(list.signedIn)
  const typesNarrowed = selectedTypes.length < FORMATS.length
  // The rows follow the typing a moment later, so the field never stutters
  const query = useDeferredValue(searchQuery)
  const onTag = useStableCallback(setTag)
  const openPage = useStableCallback(onNavigate)
  const sort = useSortChain({
    validKeys: SORT_KEYS, defaultChain: DEFAULT_CHAIN, defaultDir,
  })
  const { chain, order, isDefault, toggle: handleSort } = sort
  const [sortOpen,    setSortOpen]    = useState(false)
  const [view, setViewState] = useState(readView)
  const setView = v => { setViewState(v); try { localStorage.setItem(VIEW_KEY, v) } catch { /* private mode */ } }

  // ── Gap check ──
  const [gapsOpen, setGapsOpen] = useState(false)
  const closeGaps = useCallback(() => setGapsOpen(false), [])

  const isCompact = useIsCompact()
  const narrow    = useMediaQuery(NARROW_QUERY)
  const columns   = narrow ? NARROW_COLUMNS : COLUMNS

  // ── Edit modal (works without the Info page / AniList) ──
  const [editing, setEditing] = useState(null)
  const closeEdit = useCallback(() => setEditing(null), [])

  // Alfheim keeps this page mounted while the form is open, even if the
  // session ends under it
  useEffect(() => {
    onEditingChange?.(!!editing)
    return () => onEditingChange?.(false)
  }, [editing, onEditingChange])

  // The entry form has already updated the shared list
  const handleSaved   = () => setEditing(null)
  const handleDeleted = () => setEditing(null)

  const retryLoad = () => list.reload()

  // Every filter but the status tab and smart list (picking a tab leaves the
  // smart list): the tab counts are what each tab would show
  const narrowedList = useMemo(() => {
    let list = anime
    if (activeTag) list = list.filter((a) => hasTag(a, activeTag))
    if (typesNarrowed) list = list.filter((a) => selectedTypes.includes(a.format))
    // The app-wide matcher: accents, punctuation and word order don't
    // matter, small typos are forgiven, "aot" finds Attack on Titan; every
    // title the entry stores counts
    if (query.trim()) list = list.filter((a) => entryMatchesQuery(a, query))
    return list
  }, [anime, activeTag, typesNarrowed, selectedTypes, query])

  const counts = useMemo(() => {
    const map = { All: narrowedList.length }
    STATUS_TABS.slice(1).forEach((s) => { map[s] = narrowedList.filter((a) => a.status === s).length })
    return map
  }, [narrowedList])

  const closeSort = useCallback(() => setSortOpen(false), [])

  const filtered = useMemo(() => {
    let list = narrowedList

    if (activeSmart) list = list.filter((a) => matchesRules(a, activeSmart.rules))
    else if (weekOnly) list = list.filter((a) => WEEK_STATUSES.includes(a.status))
    else if (activeTab !== 'All') list = list.filter((a) => a.status === activeTab)

    return [...list].sort(compareByChain(order, sortValue, tieBreak))
  }, [narrowedList, activeTab, activeSmart, weekOnly, order])

  const shown = useGrowingList(filtered)
  const emptyHintNow = filtered.length === 0
    ? emptyHint({
        total: anime.length, status: activeTab, searchQuery, tag: activeTag, smartList: activeSmart, typesNarrowed, weekOnly,
        onArchive: () => onNavigate('Archive'),
        onClearFilter: clearFilter,
        onShowAll: () => setActiveTab('All'),
        onClearTag: () => setTag(null),
        onClearSmart: () => selectSmart(null),
        onShowAllTypes: showAllTypes,
      })
    : null

  // "Pick for me" (the app-wide picker, set to anime): on All or Plan to Watch
  const hasPlanned = useMemo(() => anime.some((a) => a.status === 'Plan to Watch'), [anime])
  const canPick   = list.signedIn && !loading && !loadError && (activeTab === 'All' || activeTab === 'Plan to Watch') && hasPlanned
  const canGaps   = list.signedIn && !loading && !loadError && anime.length > 0

  const tabs = STATUS_TABS.map((tab) => ({
    key: tab, label: tab, count: counts[tab] || 0,
    color: STATUS_CONFIG[tab].color, rune: STATUS_CONFIG[tab].rune,
  }))

  return (
    <div style={{ minWidth: 0 }}>
      <MyListStyles />

      {/* ── Controls: tabs · filter + tools · smart lists · sort order ── */}
      <div className="alf-section">
        <MyListToolbar
          theme={C}
          tabs={tabs}
          activeTab={activeTab}
          onTab={setActiveTab}
          search={searchQuery}
          onSearch={setSearch}
          sort={{ onOpen: () => setSortOpen(true), open: sortOpen, lit: typesNarrowed || !isDefault }}
          view={view}
          onView={setView}
          pick={canPick ? { onClick: () => openPickForMe({ realm: 'anime' }) } : null}
          gaps={canGaps ? { onClick: () => setGapsOpen(true), open: gapsOpen, title: 'Sequels you haven’t added, parts you skipped and totals that changed' } : null}
          smart={list.signedIn ? (
            <SmartListBar
              realm="anime"
              theme={C}
              entries={anime}
              statuses={STATUS_TABS.slice(1)}
              formats={FORMATS}
              unit="eps"
              activeId={activeSmart ? activeSmart.id : null}
              onSelect={selectSmart}
              enabled={list.signedIn}
            />
          ) : null}
          tag={activeTag}
          onClearTag={() => setTag(null)}
          week={weekOnly ? { label: WEEK_LABEL, onClear: () => setActiveTab('All') } : null}
          note={list.offline && !loading ? <OfflineNote /> : null}
          count={loadError ? null : { loading, n: filtered.length }}
        />
      </div>

      {/* List / Table */}
      {loading ? (
        <ListLoading />
      ) : loadError ? (
        <ListLoadError onRetry={retryLoad} />
      ) : view === 'grid' ? (
        <ListGrid
          entries={shown}
          onEdit={setEditing}
          onTag={onTag}
          isCompact={isCompact}
          empty={<EmptyNotice hint={emptyHintNow} compact={isCompact} />}
        />
      ) : isCompact ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 14 }}>
          {filtered.length === 0 ? (
            <EmptyNotice hint={emptyHintNow} compact />
          ) : (
            shown.map((a) => (
              <MobileAnimeCard key={a._id} anime={a} onEdit={setEditing} onTag={onTag} />
            ))
          )}
        </div>
      ) : (
        <div className="alf-section" style={{ ...glass, marginTop: 18 }}>
          <Filigree color={C.gold} size={12} opacity={0.45} />
          <div style={{ overflowX: 'auto', borderRadius: 16 }}>
            <table style={{ width: '100%', minWidth: tableMinWidth(columns), borderCollapse: 'separate', borderSpacing: 0 }}>
              <thead>
                <tr>
                  {columns.map((col) => (
                    <SortHeaderCell key={col.key} col={col} chain={chain} onSort={handleSort} C={C} FONT={FONT} dirLabel={dirLabel} defaultDir={defaultDir} />
                  ))}
                </tr>
              </thead>
              <tbody>
                {filtered.length === 0
                  ? <EmptyState hint={emptyHintNow} colSpan={columns.length} />
                  : shown.map((a, i) => (
                      <AnimeRow key={a._id} anime={a} index={i} onNavigate={openPage} onEdit={setEditing} onTag={onTag} narrow={narrow} />
                    ))
                }
              </tbody>
            </table>
          </div>
        </div>
      )}

      {sortOpen && (
        <SortFilterSheet
          theme={{ C, FONT }}
          ornaments={{ Filigree, RuneStone, KnotRule }}
          sort={sort}
          options={SORT_OPTIONS} dirLabel={dirLabel} defaultDir={defaultDir}
          types={TYPE_FILTERS} selected={selectedTypes} onToggleType={toggleType}
          onClose={closeSort}
          isCompact={isCompact}
        />
      )}

      {gapsOpen && (
        <GapsDialog
          realm="anime"
          theme={C}
          entries={anime}
          nodeHref={node => infoHref('anime', node.id)}
          entryHref={entry => entryHref('anime', entry)}
          onAdd={addGap}
          onFixTotal={fixGapTotal}
          unit="episodes"
          plan="Plan to Watch"
          onClose={closeGaps}
        />
      )}

      {/* Keyed by entry so each edit starts from a fresh snapshot */}
      {editing && (
        <EntryModal
          key={editing._id}
          animeData={null}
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
