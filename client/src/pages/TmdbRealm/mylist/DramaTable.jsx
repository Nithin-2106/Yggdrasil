// The desktop table: sortable column headers over one row per entry
import { SortHeaderCell } from '../../../components/SortControls'
import { DramaRow } from './DramaRows'
import { EmptyState } from './EmptyNotice'
import { tableMinWidth, dirLabel, defaultDir } from './listConfig'
import { useRealm } from '../realmContext'
import { FONT } from '../fonts'

export default function DramaTable({ columns, chain, onSort, entries, emptyProps, onOpen, onEdit, onTag, narrow }) {
  const { C, Filigree } = useRealm()
  return (
    <div className="mid-section" style={{
      position: 'relative', borderRadius: 16, marginTop: 18,
      background: `linear-gradient(180deg, rgba(${C.rgb.raised},0.72), rgba(${C.rgb.panel},0.6))`,
      border: '1px solid rgba(255,255,255,0.07)',
      boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.05), 0 18px 50px rgba(0,0,0,0.35)',
    }}>
      <Filigree color={C.gold} size={12} opacity={0.45} />
      <div style={{ overflowX: 'auto', borderRadius: 16 }}>
        <table style={{ width: '100%', minWidth: tableMinWidth(columns), borderCollapse: 'separate', borderSpacing: 0 }}>
          <thead>
            <tr>
              {columns.map(col => (
                <SortHeaderCell key={col.key} col={col} chain={chain} onSort={onSort} C={C} FONT={FONT} dirLabel={dirLabel} defaultDir={defaultDir} />
              ))}
            </tr>
          </thead>
          <tbody>
            {entries.length === 0
              ? <EmptyState {...emptyProps} colSpan={columns.length} />
              : entries.map((drama, i) => (
                  <DramaRow key={drama._id} drama={drama} index={i} onOpen={onOpen} onEdit={onEdit} onTag={onTag} narrow={narrow} />
                ))
            }
          </tbody>
        </table>
      </div>
    </div>
  )
}
