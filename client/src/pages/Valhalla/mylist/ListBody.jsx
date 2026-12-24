// client/src/pages/Valhalla/mylist/ListBody.jsx
// What sits under the toolbar: the loading and error states, or the list
// itself as covers (grid), cards (phones) or the sortable table (desktop).
import { C, FONT } from '../theme'
import { ShieldEmblem, Filigree, RuneStone } from '../ornaments'
import { behindOf } from '../chaptersBehind'
import { SortHeaderCell } from '../../../components/SortControls'
import { tableMinWidth, dirLabel, defaultDir } from './listModel'
import { glass } from './styleBits'
import { RereadIcon } from './icons'
import { MangaRow } from './MangaTable'
import { MobileMangaCard, GridCard } from './MangaCards'
import { EmptyNotice, EmptyState } from './EmptyNotice'
import { useGrowingList } from '../../../hooks/useGrowingList'

export default function ListBody({
  loading, loadError, retryLoad, listView, filtered, emptyProps, isCompact, narrow, columns,
  sortChain, toggleSort, latest, onNavigate, openEdit, setTagFilter,
}) {
  const shown = useGrowingList(filtered)
  return loading ? (
    <div role="status" style={{ padding: '64px 16px', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 14 }}>
      <span className="val-ml-spin" style={{ display: 'inline-flex' }}>
        <ShieldEmblem size={38} color={C.gold} strokeWidth={1.1} style={{ opacity: 0.6 }} />
      </span>
      <span style={{ fontFamily: FONT.story, fontStyle: 'italic', fontSize: 19, color: C.textMuted }}>
        Loading the realm…
      </span>
    </div>
  ) : loadError ? (
    <div role="alert" style={{ padding: '64px 24px', textAlign: 'center', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 16 }}>
      <RuneStone rune="ᚾ" color={C.red} size={44} />
      <div style={{ fontFamily: FONT.story, fontStyle: 'italic', fontSize: 20, color: C.textMuted }}>
        Couldn't load your list
      </div>
      <button
        type="button"
        onClick={retryLoad}
        style={{
          display: 'inline-flex', alignItems: 'center', gap: 8,
          fontFamily: FONT.display, fontSize: 11, fontWeight: 600, letterSpacing: '0.2em',
          color: C.primary, background: C.primarySoft,
          border: `1px solid ${C.primary}55`, borderRadius: 999,
          padding: '0 24px', minHeight: 44, cursor: 'pointer',
        }}
      >
        <RereadIcon size={14} />
        RETRY
      </button>
    </div>
  ) : listView === 'grid' ? (
    filtered.length === 0 ? (
      <div style={{ marginTop: 14 }}><EmptyNotice {...emptyProps} compact={isCompact} /></div>
    ) : (
      <div className="val-x-lgrid" style={{ marginTop: isCompact ? 16 : 22 }}>
        {shown.map(m => (
          <GridCard key={m._id} manga={m} onEdit={openEdit} onTag={setTagFilter} behind={behindOf(m, latest)} isCompact={isCompact} />
        ))}
      </div>
    )
  ) : isCompact ? (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 14 }}>
      {filtered.length === 0 ? (
        <EmptyNotice {...emptyProps} compact />
      ) : (
        shown.map(m => (
          <MobileMangaCard key={m._id} manga={m} onEdit={openEdit} behind={behindOf(m, latest)} onTag={setTagFilter} />
        ))
      )}
    </div>
  ) : (
    <div className="val-section" style={{ ...glass, marginTop: 18 }}>
      <Filigree color={C.gold} size={12} opacity={0.45} />
      <div style={{ overflowX: 'auto', borderRadius: 16 }}>
        <table style={{ width: '100%', minWidth: tableMinWidth(columns), borderCollapse: 'separate', borderSpacing: 0 }}>
          <thead>
            <tr>
              {columns.map(col => (
                <SortHeaderCell key={col.key} col={col} chain={sortChain} onSort={toggleSort} C={C} FONT={FONT} dirLabel={dirLabel} defaultDir={defaultDir} />
              ))}
            </tr>
          </thead>
          <tbody>
            {filtered.length === 0
              ? <EmptyState {...emptyProps} colSpan={columns.length} />
              : shown.map((m, i) => (
                  <MangaRow key={m._id} manga={m} index={i} onNavigate={onNavigate} onEdit={openEdit} narrow={narrow} behind={behindOf(m, latest)} onTag={setTagFilter} />
                ))
            }
          </tbody>
        </table>
      </div>
    </div>
  )
}
