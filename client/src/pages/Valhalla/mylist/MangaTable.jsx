// client/src/pages/Valhalla/mylist/MangaTable.jsx
// The desktop table: sortable header cells and one row per entry.
import { Link } from 'react-router-dom'
import { C, FONT, STATUS_COLOR } from '../theme'
import CoverImg from '../CoverImg'
import { infoPath } from '../links'
import { PendingSyncMark } from '../ui'
import { TagLine } from '../../../components/Tags'
import { BehindChip } from '../quickActions'
import { sortDirLabel, sortAria, formatDate } from './listModel'
import { FEATURE_VARS, placeholder } from './styleBits'
import { ArrowIcon, SortBothIcon } from './icons'
import {
  ProgressDisplay, EditButton, StatusChip, TypeBadge, FormatBadge, ScoreDisplay, ReadCountDisplay, AddedCell,
} from './pieces'

// ── Table header cell ─────────────────────────────────────────────────────────
// The small numbered disc that shows a column's place in a multi-column sort
function LevelBadge({ n, size = 16 }) {
  return (
    <span aria-hidden="true" style={{
      display: 'inline-grid', placeItems: 'center', width: size, height: size, borderRadius: '50%', flexShrink: 0,
      fontFamily: FONT.display, fontSize: size * 0.62, fontWeight: 700, letterSpacing: 0, lineHeight: 1,
      color: C.bg, background: C.gold,
    }}>{n}</span>
  )
}


export function HeaderCell({ col, chain, onSort }) {
  const level    = col.sortable ? chain.findIndex(s => s.key === col.key) : -1
  const isActive = level >= 0
  const sortDir  = isActive ? chain[level].dir : null
  // aria-sort belongs on the column the table is primarily sorted by
  const ariaSort = col.sortable ? (level === 0 ? (sortDir === 'asc' ? 'ascending' : 'descending') : 'none') : undefined
  const labelStyle = {
    fontFamily: FONT.display, fontSize: 10, letterSpacing: '0.12em', fontWeight: 700, textTransform: 'uppercase',
    whiteSpace: 'nowrap',
  }

  return (
    <th
      scope="col"
      aria-sort={ariaSort}
      style={{
        width: col.width, padding: 0, textAlign: col.align,
        borderBottom: `1px solid ${isActive ? C.gold + '66' : C.borderGold}`,
        background: isActive ? `linear-gradient(180deg, transparent, ${C.goldSoft})` : 'transparent',
      }}
    >
      {col.sortable ? (
        <button
          type="button"
          className="val-ml-th"
          onClick={() => onSort(col.key)}
          aria-label={sortAria(col.label, col.key, chain)}
          title={isActive ? `${sortDirLabel(col.key, sortDir)} (click to reverse)` : chain.length < 3 ? 'Click to sort by this too' : 'Click to sort by this'}
          style={{
            ...labelStyle,
            width: '100%', minHeight: 50, padding: '0 12px',
            display: 'flex', alignItems: 'center', gap: 6,
            justifyContent: col.align === 'center' ? 'center' : 'flex-start',
            color: isActive ? C.gold : C.textMuted,
            background: 'transparent', border: 'none', cursor: 'pointer',
          }}
        >
          {col.label}
          <span className={isActive ? undefined : 'val-ml-th-hint'} style={{ display: 'inline-flex', alignItems: 'center', gap: 4, color: isActive ? C.gold : C.textDim }}>
            {isActive ? <ArrowIcon dir={sortDir} size={12} /> : <SortBothIcon size={12} />}
            {isActive && chain.length > 1 && <LevelBadge n={level + 1} />}
          </span>
        </button>
      ) : (
        <span style={{ ...labelStyle, display: 'block', padding: '0 12px', lineHeight: '50px', color: C.textMuted }}>{col.label}</span>
      )}
    </th>
  )
}

// ── Manga row (desktop table) ───────────────────────────────────────────────
export function MangaRow({ manga, index, onNavigate, onEdit, narrow, behind, onTag }) {
  const sc = STATUS_COLOR[manga.status] || C.textMuted
  const canNavigate = !!manga.anilistId
  // Entries without an AniList link have no Info page: clicking edits them
  const activate = () => (canNavigate ? onNavigate('Info', manga.anilistId) : onEdit(manga))

  const td = { padding: '12px', borderBottom: '1px solid rgba(255,255,255,0.05)', verticalAlign: 'middle' }

  // With an Info page, the title is a real link stretched over its own cell
  // (cover + title), so middle-click and "open in new tab" work there; each
  // cell is its own positioning box, which every browser honours (older
  // Safari ignores position: relative on a <tr>). Elsewhere on the row, a
  // plain click is a mouse fallback. Without an Info page the row is not a
  // button (that would break the table): the Edit button is the control,
  // and a click anywhere on the row does the same for mouse users.
  const rowProps = { onClick: e => { if (!e.target.closest('a, button')) activate() } }

  return (
    <tr
      className={`val-ml-row${canNavigate ? ' is-link' : ''}`}
      {...rowProps}
      style={{ '--sc': sc, cursor: 'pointer' }}
    >
      {/* # with the status ember on the left edge */}
      <td style={{ ...td, textAlign: 'center', position: 'relative' }}>
        <span aria-hidden="true" className="val-ml-gem" style={{ position: 'absolute', left: 0, top: '22%', bottom: '22%', width: 2, borderRadius: 2, background: sc, boxShadow: `0 0 10px ${sc}` }} />
        <span style={{ fontFamily: FONT.display, fontSize: 13, color: C.textDim }}>{index + 1}</span>
      </td>

      {/* Cover + title + status */}
      <td style={{ ...td, position: 'relative' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 16, minWidth: 0 }}>
          <div className="val-ml-thumb" style={{
            width: 54, height: 78, flexShrink: 0, borderRadius: 9, overflow: 'hidden',
            background: C.surface, border: '1px solid rgba(255,255,255,0.08)',
            boxShadow: '0 6px 16px rgba(0,0,0,0.45)',
          }}>
            {manga.coverImage
              ? <CoverImg src={manga.coverImage} size="medium" sizes="54px" alt="" loading="lazy" style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
              : placeholder(18)
            }
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 7, minWidth: 0 }}>
            {canNavigate ? (
              <Link to={infoPath(manga.anilistId)} className="val-ml-title val-ml-link" style={{
                fontSize: 15, fontWeight: 600, lineHeight: 1.3, color: C.textMuted, textDecoration: 'none',
                overflow: 'hidden', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical',
              }}>
                {manga.title}
              </Link>
            ) : (
              <span className="val-ml-title" style={{
                fontSize: 15, fontWeight: 600, lineHeight: 1.3, color: C.textMuted,
                overflow: 'hidden', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical',
              }}>
                {manga.title}
              </span>
            )}
            {!canNavigate && (
              <span style={{ fontSize: 13, color: C.textDim, fontFamily: FONT.story, fontStyle: 'italic' }}>
                Edit only — no AniList link
              </span>
            )}
            <span style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
              <StatusChip status={manga.status} />
              <PendingSyncMark entry={manga} small />
            </span>
            {manga.customTags?.length > 0 && (
              <span style={{ ...FEATURE_VARS, position: 'relative', zIndex: 1, display: 'flex', minWidth: 0 }}>
                <TagLine tags={manga.customTags} max={3} onTagClick={onTag} />
              </span>
            )}
          </div>
        </div>
      </td>

      <td style={{ ...td, textAlign: 'center' }}>
        <span style={{ display: 'inline-flex', flexDirection: 'column', alignItems: 'center', gap: 7 }}>
          <ProgressDisplay manga={manga} />
          <BehindChip behind={behind} small style={{ alignSelf: 'center' }} />
        </span>
      </td>

      <td style={{ ...td, textAlign: 'center' }}>
        <TypeBadge type={manga.type} />
      </td>

      <td style={{ ...td, textAlign: 'center' }}>
        <span style={{ fontFamily: FONT.display, fontSize: 14, color: manga.year ? C.textMuted : C.textDim }}>{manga.year || '—'}</span>
      </td>

      <td style={td}>
        <AddedCell at={manga.createdAt} />
      </td>

      {!narrow && (
        <td style={td}>
          <span style={{ fontSize: 13, color: manga.dateCompleted ? C.textMuted : C.textDim, fontFamily: FONT.display, letterSpacing: '0.03em', whiteSpace: 'nowrap' }}>
            {formatDate(manga.dateCompleted)}
          </span>
        </td>
      )}

      {!narrow && (
        <td style={{ ...td, textAlign: 'center' }}>
          <FormatBadge format={manga.format} />
        </td>
      )}

      {!narrow && (
        <td style={{ ...td, textAlign: 'center' }}>
          <ReadCountDisplay count={manga.rereadCount} />
        </td>
      )}

      <td style={{ ...td, textAlign: 'center' }}>
        <ScoreDisplay rating={manga.rating} />
      </td>

      <td style={{ ...td, textAlign: 'center' }}>
        <span style={{ position: 'relative', zIndex: 1, display: 'inline-flex', alignItems: 'center' }}>
          <EditButton title={manga.title} onEdit={() => onEdit(manga)} size={40} />
        </span>
      </td>
    </tr>
  )
}
