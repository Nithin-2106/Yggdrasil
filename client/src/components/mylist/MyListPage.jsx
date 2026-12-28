// My List, the same page in every realm: the controls, the list, and the
// windows it opens. A realm brings its data, its `look` (MyListView) and its
// edit form.
import { useCallback, useEffect, useMemo, useState } from 'react'
import { useIsCompact, useMediaQuery } from '../../hooks/useMediaQuery'
import { useGrowingList } from '../../hooks/useGrowingList'
import { usePageTitle } from '../../hooks/usePageTitle'
import { openPickForMe } from '../../utils/globalUi'
import { WEEK_LABEL } from '../../utils/listFilters'
import { describeRules } from '../../utils/smartLists'
import { REALM_META, themeVars } from '../featureTheme'
import { knot } from '../info/infoFormat'
import GapsDialog from '../GapsDialog'
import SortFilterSheet from '../SortFilterSheet'
import SmartListDialog from '../SmartListDialog'
import { ControlBar, Heading, Narrowed, Roof, StatusTabs } from './MyListControls'
import MyListView from './MyListView'
import { canGoOn, defaultDir, dirLabel, NARROW_QUERY } from './listModel'
import { useListLayout, useMyListView } from './useMyList'
import { useOneMore } from './useOneMore'
import '@fontsource/metamorphous/400.css'
import '../carved.css'
import './MyList.css'

/**
 * realm     'anime' | 'manga' | 'drama' | 'screen'
 * list      { entries, state: 'loading' | 'error' | 'ready', retry, offline, signedIn }
 * look      see MyListView
 * model     createListModel's
 * types     [{ type, label, color }], typeOf(entry)
 * smartFormats  what a smart list's rules may pick from
 * steps     what the + needs, see useOneMore
 * ownSort, behindOf   the realm's own orders, and chapters behind
 * gaps      GapsDialog's props: { run, nodeHref, entryHref, onAdd, onFixTotal }
 * form      (entry, close) => the edit form
 * onEditing (open) => keeps the page mounted if the session ends mid-edit
 */
export default function MyListPage({ realm, list, look, model, types, typeOf, smartFormats, steps, ownSort, behindOf, gaps, form, onEditing }) {
  const meta = REALM_META[realm], { C, STATUS_COLOR, Emblem } = look, unit = meta.unit.slice(0, -1)
  usePageTitle(`My List · ${meta.name}`)
  const statuses = useMemo(() => [meta.active, 'Completed', meta.plan, 'On Hold', 'Dropped'], [meta])
  const v = useMyListView({ realm, list, statuses, types, typeOf, sortKeys: model.SORT_KEYS, ownSort })
  const isCompact = useIsCompact(), narrow = useMediaQuery(NARROW_QUERY)
  const layout = useListLayout(meta.path.slice(1))
  const [open, setOpen] = useState(null) // 'sort' | 'gaps'
  const close = useCallback(() => setOpen(null), [])
  const [smartEdit, setSmartEdit] = useState(null) // a smart list, or 'new'
  const [editing, setEditing] = useState(null)
  const closeEdit = useCallback(() => setEditing(null), [])
  const editOpen = !!editing
  useEffect(() => { onEditing?.(editOpen); return () => onEditing?.(false) }, [editOpen, onEditing])
  const drawn = useGrowingList(v.shown)

  const { entries, state, signedIn } = list
  const ready = state === 'ready'
  const planned = useMemo(() => entries.some(e => e.status === meta.plan), [entries, meta])
  const runes = useMemo(() => ({ All: 'ᚨ', [meta.active]: 'ᚹ', Completed: 'ᚲ', [meta.plan]: 'ᛈ', 'On Hold': 'ᛁ', Dropped: 'ᛞ' }), [meta])
  const onMore = useOneMore(steps, { active: meta.active, unit, entries })
  const goesOn = useCallback(e => canGoOn(e, meta.active), [meta])

  const canPick = ready && planned && (v.status === 'All' || v.status === meta.plan)
  const findGaps = ready && signedIn && entries.length > 0 ? () => setOpen('gaps') : null
  const [first, ...others] = v.sort.chain
  const by = v.sort.isDefault || !first ? 'Newest added' : `${model.SORT_OPTIONS.find(o => o.key === first.key)?.label}${others.length ? ` + ${others.length}` : ''}`

  return (
    <div className="ml" style={{ ...themeVars(C), '--ml-knot': knot(C.gold), '--ml-wait': C.crystal || C.silver }}>
      <Heading count={ready ? v.shown.length : null} isCompact={isCompact} pick={canPick ? () => openPickForMe({ realm }) : null} gaps={findGaps} />
      <Roof />
      <section className="ml-hall" aria-label="Your list">
        <StatusTabs
          tabs={['All', ...statuses].map(key => ({ key, rune: runes[key], color: STATUS_COLOR[key] || C.text, count: ready ? v.counts[key] || 0 : null }))}
          active={v.status} onChange={v.setStatus}
        />
        <ControlBar
          isCompact={isCompact} layout={layout} gaps={findGaps}
          find={{ value: v.search, onChange: v.setSearch }}
          sort={{ by, lit: v.typesNarrowed || !v.sort.isDefault, open: open === 'sort', onOpen: () => setOpen('sort') }}
          smart={signedIn ? { realm, entries, unit: meta.short, activeId: v.smart?.id || null, onSelect: v.setSmart, onNew: () => setSmartEdit('new') } : null}
        />
        <Narrowed
          smart={v.smart && { name: v.smart.name, rules: describeRules(v.smart.rules, meta.short), onEdit: () => setSmartEdit(v.smart), onClear: () => v.setSmart(null) }}
          lost={v.smartLost}
          week={v.week && { label: WEEK_LABEL, onClear: () => v.setStatus('All') }}
          tag={v.tag && { name: v.tag, onClear: () => v.setTag(null) }}
          offline={list.offline && ready}
        />
        <MyListView
          look={look} runes={runes} state={state} onRetry={list.retry} view={layout[0]} isCompact={isCompact}
          entries={drawn} columns={narrow ? model.NARROW_COLUMNS : model.COLUMNS} sort={v.sort} behindOf={behindOf}
          empty={{ total: entries.length, status: v.status, search: v.search, tag: v.tag, smart: v.smart?.name, typesNarrowed: v.typesNarrowed, week: v.week }}
          clear={{ search: () => v.setSearch(''), tag: () => v.setTag(null), smart: () => v.setSmart(null), types: v.allTypes, status: () => v.setStatus('All') }}
          archive={`${meta.path}?page=Archive`}
          unit={unit} goesOn={goesOn} onMore={onMore} onEdit={setEditing} onTag={v.setTag}
        />
      </section>
      <div className="ml-end" aria-hidden="true"><Emblem size={24} color={C.gold} strokeWidth={1.6} /></div>

      {open === 'sort' && (
        <SortFilterSheet
          C={C} sort={v.sort} options={model.SORT_OPTIONS} dirLabel={dirLabel} defaultDir={defaultDir}
          types={types.map(t => ({ ...t, n: v.typeCounts[t.type] || 0 }))} selected={v.selected} onToggleType={v.toggleType} onAllTypes={v.allTypes}
          found={v.shown.length} onClose={close}
        />
      )}
      {open === 'gaps' && <GapsDialog realm={realm} theme={C} entries={entries} unit={meta.unit} plan={meta.plan} onClose={close} {...gaps} />}
      {smartEdit && (
        <SmartListDialog
          realm={realm} theme={C} entries={entries} statuses={statuses} formats={smartFormats} unit={meta.short}
          editing={smartEdit} activeId={v.smart?.id || null} onSelect={v.setSmart} onClose={() => setSmartEdit(null)}
        />
      )}
      {/* Keyed by entry, so each edit starts afresh */}
      {editing && form(editing, closeEdit)}
    </div>
  )
}
