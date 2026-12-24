// My List, the same page in every realm: the controls, the list, and the
// windows it opens. A realm brings its data, its `look` (MyListView) and its
// edit form.
import { useCallback, useEffect, useMemo, useState } from 'react'
import { useIsCompact, useMediaQuery } from '../../hooks/useMediaQuery'
import { useGrowingList } from '../../hooks/useGrowingList'
import { usePageTitle } from '../../hooks/usePageTitle'
import { openPickForMe } from '../../utils/globalUi'
import { WEEK_LABEL } from '../../utils/listFilters'
import { REALM_META } from '../featureTheme'
import GapsDialog from '../GapsDialog'
import MyListToolbar from '../MyListToolbar'
import SortFilterSheet from '../SortFilterSheet'
import { SmartListBar } from '../SmartLists'
import MyListView from './MyListView'
import { defaultDir, dirLabel, NARROW_QUERY } from './listModel'
import { useListLayout, useMyListView } from './useMyList'

const OfflineNote = () => <span className="ml-offline" role="status">Offline copy. Changes will sync.</span>

/**
 * realm     'anime' | 'manga' | 'drama' | 'screen'
 * list      { entries, state: 'loading' | 'error' | 'ready', retry, offline, signedIn }
 * look      see MyListView
 * model     createListModel's
 * types     [{ type, label, color }], typeOf(entry)
 * smartFormats  what a smart list's rules may pick from
 * ownSort, behindOf   the realm's own orders, and chapters behind
 * gaps      GapsDialog's props: { run, nodeHref, entryHref, onAdd, onFixTotal }
 * form      (entry, close) => the edit form
 * onEditing (open) => keeps the page mounted if the session ends mid-edit
 */
export default function MyListPage({ realm, list, look, model, types, typeOf, smartFormats, ownSort, behindOf, gaps, form, onEditing }) {
  const meta = REALM_META[realm], { C, STATUS_COLOR } = look
  usePageTitle(`My List · ${meta.name}`)
  const statuses = useMemo(() => [meta.active, 'Completed', meta.plan, 'On Hold', 'Dropped'], [meta])
  const v = useMyListView({ realm, list, statuses, types, typeOf, sortKeys: model.SORT_KEYS, ownSort })
  const isCompact = useIsCompact(), narrow = useMediaQuery(NARROW_QUERY)
  const [layout, setLayout] = useListLayout(meta.path.slice(1))
  const [open, setOpen] = useState(null) // 'sort' | 'gaps'
  const close = useCallback(() => setOpen(null), [])
  const [editing, setEditing] = useState(null)
  const closeEdit = useCallback(() => setEditing(null), [])
  const editOpen = !!editing
  useEffect(() => { onEditing?.(editOpen); return () => onEditing?.(false) }, [editOpen, onEditing])
  const drawn = useGrowingList(v.shown)

  const { entries, state, signedIn } = list
  const ready = state === 'ready'
  const planned = useMemo(() => entries.some(e => e.status === meta.plan), [entries, meta])
  const RUNES = { All: 'ᚨ', [meta.active]: 'ᚹ', Completed: 'ᚲ', [meta.plan]: 'ᛈ', 'On Hold': 'ᛁ', Dropped: 'ᛞ' }

  return (
    <div style={{ minWidth: 0 }}>
      <MyListToolbar
        theme={C}
        tabs={['All', ...statuses].map(s => ({ key: s, label: s, count: v.counts[s] || 0, color: STATUS_COLOR[s] || C.text, rune: RUNES[s] }))}
        activeTab={v.status} onTab={v.setStatus}
        search={v.search} onSearch={v.setSearch}
        sort={{ onOpen: () => setOpen('sort'), open: open === 'sort', lit: v.typesNarrowed || !v.sort.isDefault }}
        view={layout} onView={setLayout}
        pick={ready && planned && (v.status === 'All' || v.status === meta.plan) ? { onClick: () => openPickForMe({ realm }) } : null}
        gaps={ready && signedIn && entries.length > 0 ? { onClick: () => setOpen('gaps'), open: open === 'gaps', title: `Sequels you haven’t added, parts you skipped and ${meta.unit.slice(0, -1)} totals that changed` } : null}
        smart={signedIn && <SmartListBar realm={realm} theme={C} entries={entries} statuses={statuses} formats={smartFormats} unit={meta.short} activeId={v.smart?.id || null} onSelect={v.setSmart} enabled={signedIn} />}
        tag={v.tag || null} onClearTag={() => v.setTag(null)}
        week={v.week ? { label: WEEK_LABEL, onClear: () => v.setStatus('All') } : null}
        note={list.offline && ready ? <OfflineNote /> : null}
        count={state === 'error' ? null : { loading: !ready, n: v.shown.length }}
      />

      <MyListView
        look={look} state={state} onRetry={list.retry} view={layout} isCompact={isCompact}
        entries={drawn} columns={narrow ? model.NARROW_COLUMNS : model.COLUMNS} sort={v.sort} behindOf={behindOf}
        empty={{ total: entries.length, status: v.status, search: v.search, tag: v.tag, smart: v.smart?.name, typesNarrowed: v.typesNarrowed, week: v.week }}
        clear={{ search: () => v.setSearch(''), tag: () => v.setTag(null), smart: () => v.setSmart(null), types: v.allTypes, status: () => v.setStatus('All') }}
        archive={`${meta.path}?page=Archive`}
        onEdit={setEditing} onTag={v.setTag}
      />

      {open === 'sort' && (
        <SortFilterSheet
          C={C} sort={v.sort} options={model.SORT_OPTIONS} dirLabel={dirLabel} defaultDir={defaultDir}
          types={types.map(t => ({ ...t, n: v.typeCounts[t.type] || 0 }))} selected={v.selected} onToggleType={v.toggleType} onAllTypes={v.allTypes}
          found={v.shown.length} onClose={close}
        />
      )}
      {open === 'gaps' && <GapsDialog realm={realm} theme={C} entries={entries} unit={meta.unit} plan={meta.plan} onClose={close} {...gaps} />}
      {/* Keyed by entry, so each edit starts afresh */}
      {editing && form(editing, closeEdit)}
    </div>
  )
}
