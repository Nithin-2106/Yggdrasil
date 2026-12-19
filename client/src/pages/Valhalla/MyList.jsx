// client/src/pages/Valhalla/MyList.jsx
import { useState, useEffect, useMemo, useRef, useCallback, useId } from 'react'
import axios from 'axios'
import { Link, useLocation, useNavigationType } from 'react-router-dom'
import { useIsCompact, useMediaQuery } from '../../hooks/useMediaQuery'
import { usePageTitle } from '../../hooks/usePageTitle'
import { useAuth } from '../../context/AuthContext'
import { C, FONT, STATUS_COLOR, TYPE_COLOR } from './theme'
import { ShieldEmblem, Filigree, RuneStone, KnotRule } from './ornaments'
import { useDialog } from './a11y'
import { useUrlParams, pick } from './urlState'
import EntryModal from './EntryModal'
import CoverImg from './CoverImg'
import { infoPath, pagePath } from './links'
import { RelTime, EmptyHint, PendingSyncMark, OfflineCopyNote } from './ui'
import { myScoreColor, myScoreHint } from './uiShared'
import { useMangaList, refreshMangaList, useListIsOfflineCopy, upsertCachedEntry, resolveEntryId, liveCachedEntry } from './listCache'
import { TagLine } from '../../components/Tags'
import { SmartListBar } from '../../components/SmartLists'
import GapsDialog from '../../components/GapsDialog'
import { themeVars, infoHref, entryHref } from '../../components/featureTheme'
import { normaliseTag, hasTag } from '../../utils/tags'
import { matchesRules, useSmartLists } from '../../utils/smartLists'
import { anilistPayload } from '../../utils/quickAdd'
import { openPickForMe } from '../../utils/globalUi'
import { entryMatchesQuery } from '../../utils/entryTitles'
import MyListToolbar from '../../components/MyListToolbar'
import { useSortChain, compareByChain } from '../../hooks/useSortChain'
import SortChainBar from '../../components/SortChainBar'
import { useLatestChapters, behindOf } from './chaptersBehind'
import { BehindChip } from './quickActions'
import './extras.css'

const STATUS_TABS = ['All', 'Reading', 'Completed', 'Plan to Read', 'On Hold', 'Dropped']

// Same runes as the Info page's status chips. On Hold uses Isa (ice).
const STATUS_CONFIG = {
  'All':          { color: C.gold,                        rune: 'ᚨ' },
  'Reading':      { color: STATUS_COLOR.Reading,          rune: 'ᚹ' },
  'Completed':    { color: STATUS_COLOR.Completed,        rune: 'ᚲ' },
  'Plan to Read': { color: STATUS_COLOR['Plan to Read'],  rune: 'ᛈ' },
  'On Hold':      { color: STATUS_COLOR['On Hold'],       rune: 'ᛁ' },
  'Dropped':      { color: STATUS_COLOR.Dropped,          rune: 'ᛞ' },
}

const TYPE_FILTERS = [
  { type: 'Manhwa', label: 'Manhwa' },
  { type: 'Manga',  label: 'Manga' },
  { type: 'Manhua', label: 'Manhua' },
]
const ALL_TYPE_VALUES = TYPE_FILTERS.map(t => t.type)

// What a smart list's rules may pick from (a rule matches type or format)
const SMART_STATUSES = ['Reading', 'Completed', 'Plan to Read', 'On Hold', 'Dropped']
const SMART_FORMATS  = ['Manga', 'Manhwa', 'Manhua', 'Series', 'Special']
// The shared feature styles (tag lines) read the realm palette from these
const FEATURE_VARS = themeVars(C)

// Every order the list can be put in. The Sort & filter sheet offers them
// all; on desktop most are also table columns.
const SORT_OPTIONS = [
  { key: 'createdAt',     label: 'Date Added' },
  { key: 'title',         label: 'Title' },
  { key: 'status',        label: 'Status' },
  { key: 'rating',        label: 'My Score' },
  { key: 'type',          label: 'Type' },
  { key: 'year',          label: 'Year' },
  { key: 'progress',      label: 'Chapters Read' },
  { key: 'behind',        label: 'Most behind' },
  { key: 'dateCompleted', label: 'Date Completed' },
  { key: 'updatedAt',     label: 'Last Updated' },
  { key: 'format',        label: 'Format' },
  { key: 'rereadCount',   label: 'Times Read' },
]

// The cover thumbnail sits inside the Title cell. Every realm's table has
// the same order: #, Title, Progress, (realm column), Year, Added,
// Completed, Format, Rereads, My Score, Actions.
const COLUMNS = [
  { key: 'index',         label: '#',         sortable: false, width: 48,     align: 'center' },
  { key: 'title',         label: 'Title',     sortable: true,  width: 'auto', align: 'left'   },
  { key: 'progress',      label: 'Progress',  sortable: true,  width: 124,    align: 'center' },
  { key: 'type',          label: 'Type',      sortable: true,  width: 104,    align: 'center' },
  { key: 'year',          label: 'Year',      sortable: true,  width: 72,     align: 'center' },
  { key: 'createdAt',     label: 'Added',     sortable: true,  width: 124,    align: 'left'   },
  { key: 'dateCompleted', label: 'Completed', sortable: true,  width: 124,    align: 'left'   },
  { key: 'format',        label: 'Format',    sortable: true,  width: 104,    align: 'center' },
  { key: 'rereadCount',   label: 'Rereads',   sortable: true,  width: 108,    align: 'center' },
  { key: 'rating',        label: 'My Score',  sortable: true,  width: 136,    align: 'center' },
  { key: 'edit',          label: 'Actions',   sortable: false, width: 72,     align: 'center' },
]

// Narrower desktops (below 1340px) drop the lowest-value columns so the
// table fits without sideways scrolling; their sorts stay in the sheet.
const NARROW_HIDDEN = new Set(['dateCompleted', 'format', 'rereadCount'])
const NARROW_QUERY  = '(max-width: 1339px)'
const NARROW_COLUMNS = COLUMNS.filter(c => !NARROW_HIDDEN.has(c.key))
// The table never squeezes the title below 230px
const tableMinWidth = cols => cols.reduce((sum, c) => sum + (typeof c.width === 'number' ? c.width : 230), 0)
const SORT_KEYS = new Set([...SORT_OPTIONS.map(o => o.key), ...COLUMNS.filter(c => c.sortable).map(c => c.key)])
const DEFAULT_CHAIN = [{ key: 'createdAt', dir: 'desc' }]

// Text sorts start A→Z (status in tab order); numbers and dates start with
// the biggest / newest (Date Added newest first, My Score highest first…).
const ASC_FIRST = ['title', 'type', 'format', 'status']
const defaultDir = key => (ASC_FIRST.includes(key) ? 'asc' : 'desc')

// Names in the "Sorted by" strip, and what each direction means there
const SORT_LABELS = {
  createdAt: 'Date added', title: 'Title', status: 'Status', rating: 'My score', type: 'Type', year: 'Year',
  progress: 'Chapters read', behind: 'Chapters behind', dateCompleted: 'Completed',
  updatedAt: 'Last updated', format: 'Format', rereadCount: 'Rereads',
}
function sortDirLabel(key, dir) {
  const asc = dir === 'asc'
  switch (key) {
    case 'title': case 'type': case 'format': return asc ? 'A → Z' : 'Z → A'
    case 'status':        return asc ? 'Reading first' : 'Dropped first'
    case 'rating':        return asc ? 'low → high' : 'high → low'
    case 'year':          return asc ? 'oldest first' : 'newest first'
    case 'createdAt': case 'dateCompleted': case 'updatedAt':
      return asc ? 'oldest first' : 'newest first'
    case 'progress':      return asc ? 'fewest first' : 'most first'
    case 'behind': case 'rereadCount': return asc ? 'fewest first' : 'most first'
    default:              return asc ? 'ascending' : 'descending'
  }
}

// The value an entry sorts by, or null when it has none (no score, no year,
// never re-read, not completed…). Those always go last, in either direction.
// Text compares ignoring case and accents (compareByChain's collator).
function sortValue(m, key, latest) {
  const time = iso => (iso ? new Date(iso).getTime() || null : null)
  switch (key) {
    case 'rating':        return Number(m.rating) > 0 ? Number(m.rating) : null
    case 'rereadCount':   return m.rereadCount > 0 ? m.rereadCount : null
    case 'year':          return Number(m.year) || null
    case 'progress':      return Number(m.chapters?.current) > 0 ? Number(m.chapters.current) : null
    case 'behind':        return behindOf(m, latest)
    case 'dateCompleted': return time(m.dateCompleted)
    case 'createdAt':     return time(m.createdAt)
    case 'updatedAt':     return time(m.updatedAt || m.createdAt)
    case 'title':         return (m.title || '').trim() || null
    case 'status': {
      const i = STATUS_TABS.indexOf(m.status)
      return i < 0 ? null : i
    }
    default: {
      const text = (m[key] ?? '').toString().trim()
      return text || null
    }
  }
}

// Last resort when every level ties: title, then newest added
const titleCollator = new Intl.Collator(undefined, { sensitivity: 'base', numeric: true })
function tieBreak(a, b) {
  return titleCollator.compare(a.title || '', b.title || '')
    || (new Date(b.createdAt).getTime() || 0) - (new Date(a.createdAt).getTime() || 0)
}

// Chapters read, with a total when one is known: "CH 45 / 120", "45 / ?" or —.
// Half chapters (45.5) print as they are.
function progressParts(manga) {
  const cur   = Number(manga.chapters?.current) || 0
  const total = Number(manga.chapters?.total) > 0 ? Number(manga.chapters.total) : null
  if (!total && cur <= 0) return null
  return { cur, total, pct: total ? Math.min(100, (cur / total) * 100) : null }
}

function ProgressDisplay({ manga, align = 'center' }) {
  const p = progressParts(manga)
  if (!p) return <span style={{ color: C.textDim, fontFamily: FONT.display, fontSize: 14 }}>—</span>
  return (
    <span style={{ display: 'inline-flex', flexDirection: 'column', alignItems: align === 'center' ? 'center' : 'flex-start', gap: 5 }}>
      <span style={{ fontFamily: FONT.display, fontSize: 13, color: C.textMuted, whiteSpace: 'nowrap' }}>
        {p.total && <span style={{ fontSize: 9.5, letterSpacing: '0.18em', color: C.primary, marginRight: 6 }}>CH</span>}
        <span style={{ color: C.text, fontWeight: 700 }}>{p.cur}</span>
        <span style={{ color: C.textDim }}> / {p.total ?? '?'}</span>
      </span>
      {p.pct != null && (
        <span aria-hidden="true" style={{ width: 72, height: 3, borderRadius: 3, background: 'rgba(255,255,255,0.08)', overflow: 'hidden' }}>
          <span style={{ display: 'block', height: '100%', width: `${p.pct}%`, background: `linear-gradient(90deg, ${C.aurora}, ${C.primary})` }} />
        </span>
      )}
    </span>
  )
}

function formatDate(iso) {
  if (!iso) return '—'
  return new Date(iso).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'UTC' })
}

// The one shared /10 scale (same colours in every realm)
const scoreColor = myScoreColor

const glass = {
  position: 'relative', borderRadius: 16,
  background: 'linear-gradient(180deg, rgba(38,26,19,0.72), rgba(26,18,14,0.6))',
  border: '1px solid rgba(255,255,255,0.07)',
  boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.05), 0 18px 50px rgba(0,0,0,0.35)',
}

const placeholder = (size = 18) => (
  <div style={{
    width: '100%', height: '100%', display: 'grid', placeItems: 'center',
    background: `radial-gradient(circle at 50% 40%, ${C.surfaceHover}, ${C.bg})`,
  }}>
    <ShieldEmblem size={size} color={C.textDim} strokeWidth={1.2} />
  </div>
)

// ── Icons ─────────────────────────────────────────────────────────────────────
const svgBase = { fill: 'none', stroke: 'currentColor', strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true }

function CloseIcon({ size = 14 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" {...svgBase} strokeWidth="2">
      <path d="M6 6l12 12M18 6L6 18" />
    </svg>
  )
}

function ArrowIcon({ dir = 'asc', size = 12 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" {...svgBase} strokeWidth="2.2">
      {dir === 'asc' ? <path d="M12 19V5M6 11l6-6 6 6" /> : <path d="M12 5v14M6 13l6 6 6-6" />}
    </svg>
  )
}

function SortBothIcon({ size = 12 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" {...svgBase} strokeWidth="2">
      <path d="M8 10l4-4 4 4M8 14l4 4 4-4" />
    </svg>
  )
}

function RereadIcon({ size = 13 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" {...svgBase} strokeWidth="1.9">
      <path d="M20 12a8 8 0 1 1-2.3-5.6M20 4v5h-5" />
    </svg>
  )
}

function CheckIcon({ size = 12 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" {...svgBase} strokeWidth="2.4">
      <path d="M5 12.5l4.5 4.5L19 7" />
    </svg>
  )
}

function StarIcon({ size = 12, color, filled = true }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" style={{ flexShrink: 0 }}>
      <path
        d="M12 2.8l2.75 5.9 6.45.75-4.78 4.4 1.27 6.37L12 17.02 6.31 20.22l1.27-6.37L2.8 9.45l6.45-.75z"
        fill={filled ? color : 'none'} stroke={color} strokeWidth="1.4" strokeLinejoin="round"
        opacity={filled ? 1 : 0.3}
      />
    </svg>
  )
}

function CalendarIcon({ size = 12 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" {...svgBase} strokeWidth="1.8">
      <rect x="4" y="5" width="16" height="15" rx="3" /><path d="M8 3v4M16 3v4M4 10h16" />
    </svg>
  )
}

function PencilIcon({ size = 16 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" {...svgBase} strokeWidth="1.8">
      <path d="M4 20h4L19 9l-4-4L4 16v4z" /><path d="M13.5 6.5l4 4" />
    </svg>
  )
}

// Opens the edit form for one entry. Sits inside a clickable row/card, so
// clicks and key presses must not reach the row (which opens the Info page).
function EditButton({ title, onEdit, size = 40 }) {
  const stop = e => e.stopPropagation()
  return (
    <button
      type="button"
      className="val-ml-edit"
      aria-label={`Edit ${title}`}
      title="Edit"
      onClick={e => { e.stopPropagation(); onEdit() }}
      onKeyDown={stop}
      onPointerDown={stop}
      style={{
        width: size, height: size, flexShrink: 0, borderRadius: '50%',
        display: 'grid', placeItems: 'center', padding: 0,
        background: 'rgba(16,11,8,0.7)', border: `1px solid ${C.borderGold}`,
        color: C.gold, cursor: 'pointer',
        WebkitTapHighlightColor: 'transparent', touchAction: 'manipulation',
      }}
    >
      <PencilIcon size={size >= 44 ? 17 : 15} />
    </button>
  )
}

// ── Small pieces ──────────────────────────────────────────────────────────────
function StatusChip({ status, small }) {
  const sc = STATUS_COLOR[status] || C.textMuted
  return (
    <span style={{
      display: 'inline-flex', alignItems: 'center', gap: 6, alignSelf: 'flex-start',
      fontSize: small ? 9 : 10, fontWeight: 600, letterSpacing: '0.1em', color: sc,
      padding: small ? '3px 9px' : '4px 11px', borderRadius: 999,
      border: `1px solid ${sc}44`, background: `${sc}12`,
      fontFamily: FONT.display, whiteSpace: 'nowrap',
    }}>
      <span aria-hidden="true" style={{ width: 6, height: 6, borderRadius: '50%', background: sc, boxShadow: `0 0 8px ${sc}` }} />
      {status}
    </span>
  )
}

function TypeBadge({ type }) {
  if (!type) return <span style={{ color: C.textDim, fontFamily: FONT.display }}>—</span>
  const tc = TYPE_COLOR[type] || C.primary
  return (
    <span style={{
      display: 'inline-block', fontSize: 10, fontWeight: 600, letterSpacing: '0.14em', color: tc,
      padding: '4px 11px', borderRadius: 999, border: `1px solid ${tc}55`, background: `${tc}12`,
      fontFamily: FONT.display, whiteSpace: 'nowrap',
    }}>{type}</span>
  )
}

function FormatBadge({ format }) {
  if (!format) return <span style={{ color: C.textDim, fontFamily: FONT.display }}>—</span>
  return (
    <span style={{
      display: 'inline-block', fontSize: 10, fontWeight: 600, letterSpacing: '0.14em', color: C.textMuted,
      padding: '4px 11px', borderRadius: 999, border: '1px solid rgba(255,255,255,0.12)', background: 'rgba(255,255,255,0.03)',
      fontFamily: FONT.display, whiteSpace: 'nowrap',
    }}>{format}</span>
  )
}

// Small dark-glass badge that sits on covers (as on the Dashboard).
function PosterBadge({ color, children, style }) {
  return (
    <div style={{
      position: 'absolute', padding: '2px 7px', borderRadius: 999,
      background: C.veil, border: `1px solid ${color}66`,
      fontSize: 8, letterSpacing: '0.12em', color, fontFamily: FONT.display, fontWeight: 600,
      lineHeight: 1.3, whiteSpace: 'nowrap',
      ...style,
    }}>{children}</div>
  )
}

// ── Score display ─────────────────────────────────────────────────────────────
function ScoreDisplay({ rating }) {
  if (!rating) {
    return <span style={{ color: C.textDim, fontSize: 14, fontFamily: FONT.display }}>—</span>
  }
  const color  = scoreColor(rating)
  const filled = Math.round(rating / 2)
  return (
    <div role="img" title={myScoreHint(rating)} style={{ display: 'flex', alignItems: 'center', gap: 8, justifyContent: 'center' }} aria-label={myScoreHint(rating)}>
      <div style={{ display: 'flex', gap: 2 }}>
        {Array.from({ length: 5 }, (_, i) => <StarIcon key={i} size={12} color={color} filled={i < filled} />)}
      </div>
      <span style={{ fontFamily: FONT.display, fontSize: 15, fontWeight: 700, color, textShadow: `0 0 12px ${color}55`, minWidth: 22, textAlign: 'left' }}>
        {rating}
      </span>
    </div>
  )
}

function ReadCountDisplay({ count }) {
  const n = count || 0
  // Only real re-reads show a number
  if (n <= 0) return <span style={{ color: C.textDim, fontFamily: FONT.display, fontSize: 14 }}>—</span>
  return (
    <span style={{
      display: 'inline-flex', alignItems: 'center', gap: 6,
      fontFamily: FONT.display, fontSize: 14, fontWeight: 700,
      color: n > 0 ? C.primary : C.textDim,
    }}>
      {n > 0 && <span style={{ opacity: 0.75, display: 'inline-flex' }}><RereadIcon size={13} /></span>}
      {n}
    </span>
  )
}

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

// What a sort button says to screen readers
function sortAria(label, key, chain) {
  const i = chain.findIndex(s => s.key === key)
  if (i < 0) return `Sort by ${label}`
  const how = sortDirLabel(key, chain[i].dir)
  return `${label}: sorted ${how}${chain.length > 1 ? `, level ${i + 1} of ${chain.length}` : ''}. Activate to reverse.`
}

function HeaderCell({ col, chain, onSort }) {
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

// "3 days ago", the full date on hover and for screen readers
function AddedCell({ at }) {
  const ok = at && !Number.isNaN(new Date(at).getTime())
  if (!ok) return <span style={{ color: C.textDim, fontSize: 14, fontFamily: FONT.display }}>—</span>
  return (
    <RelTime date={at} style={{ position: 'relative', whiteSpace: 'nowrap', fontSize: 13, color: C.textMuted, fontFamily: FONT.display, letterSpacing: '0.03em' }} />
  )
}

// ── Manga row (desktop table) ───────────────────────────────────────────────
function MangaRow({ manga, index, onNavigate, onEdit, narrow, behind, onTag }) {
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
            width: 46, height: 66, flexShrink: 0, borderRadius: 8, overflow: 'hidden',
            background: C.surface, border: '1px solid rgba(255,255,255,0.08)',
            boxShadow: '0 6px 16px rgba(0,0,0,0.45)',
          }}>
            {manga.coverImage
              ? <CoverImg src={manga.coverImage} size="medium" sizes="46px" alt="" loading="lazy" style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
              : placeholder(16)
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

// ── Mobile card ───────────────────────────────────────────────────────────────
function MobileMangaCard({ manga, onEdit, behind, onTag }) {
  const sc = STATUS_COLOR[manga.status] || C.textMuted
  const tc = TYPE_COLOR[manga.type] || C.primary
  const canNavigate = !!manga.anilistId
  const reads = manga.rereadCount || 0
  const rc = manga.rating ? scoreColor(manga.rating) : C.textDim
  const prog = progressParts(manga)

  // With an Info page: a real link laid over the card, and the Edit button
  // above it as a sibling (never a button inside a link). Without one, the
  // card is not itself a button (it holds one): a tap anywhere opens the
  // edit form, and the Edit button is the control for keyboard and screen
  // readers.
  return (
    <div
      className="val-ml-card"
      {...(canNavigate ? {} : { onClick: e => { if (!e.target.closest('a, button')) onEdit(manga) } })}
      style={{
        position: 'relative', overflow: 'hidden',
        display: 'flex', gap: 12, padding: '10px 12px 10px 10px',
        borderRadius: 14,
        background: `linear-gradient(90deg, ${sc}10, rgba(38,26,19,0.62) 38%, rgba(26,18,14,0.5))`,
        border: '1px solid rgba(255,255,255,0.06)',
        boxShadow: '0 8px 22px rgba(0,0,0,0.35)',
        cursor: 'pointer',
        WebkitTapHighlightColor: 'transparent', touchAction: 'manipulation',
      }}
    >
      <span aria-hidden="true" style={{ position: 'absolute', left: 0, top: '18%', bottom: '18%', width: 2, borderRadius: 2, background: sc, boxShadow: `0 0 10px ${sc}` }} />
      {canNavigate && (
        <Link
          to={infoPath(manga.anilistId)}
          className="val-ml-card-link"
          aria-label={manga.title}
          style={{ position: 'absolute', inset: 0, zIndex: 1, borderRadius: 14, WebkitTapHighlightColor: 'transparent' }}
        />
      )}

      <div style={{
        width: 72, height: 104, flexShrink: 0, position: 'relative',
        borderRadius: 10, overflow: 'hidden', background: C.surface,
        border: '1px solid rgba(255,255,255,0.08)',
      }}>
        {manga.coverImage
          ? <CoverImg src={manga.coverImage} sizes="72px" alt="" loading="lazy" style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
          : placeholder(22)
        }
        {manga.type && (
          <>
            <div aria-hidden="true" style={{ position: 'absolute', inset: 0, background: 'linear-gradient(180deg, rgba(12,8,6,0.5), transparent 35%)' }} />
            <PosterBadge color={tc} style={{ top: 5, left: 5 }}>{manga.type}</PosterBadge>
          </>
        )}
      </div>

      <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 6 }}>
        <span style={{
          fontSize: 14, fontWeight: 600, color: C.text, lineHeight: 1.3,
          display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden',
          overflowWrap: 'anywhere',
        }}>{manga.title}</span>

        <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap', fontFamily: FONT.display }}>
          {manga.rating ? (
            <span title={myScoreHint(manga.rating)} style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: 13, fontWeight: 700, color: rc }}>
              <StarIcon size={12} color={rc} /><span aria-hidden="true">{manga.rating}</span><span className="val-sr">My score: {myScoreHint(manga.rating)}</span>
            </span>
          ) : (
            <span style={{ fontSize: 12, color: C.textDim }}>—</span>
          )}
          {manga.format && <span style={{ fontSize: 11, color: C.textMuted, letterSpacing: '0.06em' }}>{manga.format}</span>}
          {manga.year && <span style={{ fontSize: 11, color: C.textDim }}>{manga.year}</span>}
          {reads > 0 && (
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: 11, fontWeight: 700, color: C.primary }}>
              <RereadIcon size={12} />{reads}
            </span>
          )}
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontFamily: FONT.display, minWidth: 0 }}>
          <span style={{ fontSize: 9.5, letterSpacing: '0.18em', color: C.primary }}>CH</span>
          <span style={{ fontSize: 12, color: prog ? C.text : C.textDim, fontWeight: 700, whiteSpace: 'nowrap' }}>
            {prog ? <>{prog.cur}<span style={{ color: C.textDim, fontWeight: 400 }}> / {prog.total ?? '?'}</span></> : '—'}
          </span>
          {prog?.pct != null && (
            <span aria-hidden="true" style={{ flex: '0 1 64px', minWidth: 24, height: 3, borderRadius: 3, background: 'rgba(255,255,255,0.08)', overflow: 'hidden' }}>
              <span style={{ display: 'block', height: '100%', width: `${prog.pct}%`, background: `linear-gradient(90deg, ${C.aurora}, ${C.primary})` }} />
            </span>
          )}
        </div>
        {behind != null && <BehindChip behind={behind} small />}

        {manga.dateCompleted && (
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: 10.5, color: C.textDim, fontFamily: FONT.display, letterSpacing: '0.03em' }}>
            <CalendarIcon size={11} />{formatDate(manga.dateCompleted)}
          </span>
        )}

        {!canNavigate && (
          <span style={{ fontSize: 12.5, color: C.textDim, fontFamily: FONT.story, fontStyle: 'italic' }}>
            Edit only — no AniList link
          </span>
        )}

        {manga.customTags?.length > 0 && (
          <span style={{ ...FEATURE_VARS, position: 'relative', zIndex: 2, display: 'flex', minWidth: 0 }}>
            <TagLine tags={manga.customTags} max={2} onTagClick={onTag} />
          </span>
        )}

        <div style={{ marginTop: 'auto', display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', minWidth: 0 }}>
          <StatusChip status={manga.status} small />
          {manga.pendingSync
            ? <PendingSyncMark entry={manga} small />
            : <RelTime date={manga.createdAt} prefix="Added " style={{ fontSize: 11.5, color: C.textDim, fontFamily: FONT.story, fontStyle: 'italic' }} />}
        </div>
      </div>

      <div style={{ alignSelf: 'center', flexShrink: 0, position: 'relative', zIndex: 2, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6 }}>
        <EditButton title={manga.title} onEdit={() => onEdit(manga)} size={44} />
      </div>
    </div>
  )
}

// ── Cover grid (the other way to see the list) ──────────────────────────────
const VIEW_KEY = 'ygg:valhalla:listView'
function readListView() {
  try { return window.localStorage.getItem(VIEW_KEY) === 'grid' ? 'grid' : 'table' } catch { return 'table' }
}
function writeListView(v) {
  try { window.localStorage.setItem(VIEW_KEY, v) } catch { /* storage blocked */ }
}

function GridCard({ manga, onEdit, onTag, behind, isCompact }) {
  const sc = STATUS_COLOR[manga.status] || C.textMuted
  const tc = TYPE_COLOR[manga.type] || C.primary
  const canNavigate = !!manga.anilistId
  const prog = progressParts(manga)
  const rc = manga.rating ? scoreColor(manga.rating) : C.textDim
  // Like a row: with an Info page the card is a link (cover + title);
  // without one a click opens the edit form, and Edit is the control.
  return (
    <div
      className="val-x-lcard"
      {...(canNavigate ? {} : { onClick: e => { if (!e.target.closest('a, button')) onEdit(manga) } })}
      style={{ '--sc': sc }}
    >
      <div className="val-x-poster" style={{ aspectRatio: '2 / 3' }}>
        {manga.coverImage
          ? <CoverImg src={manga.coverImage} sizes={isCompact ? '45vw' : '180px'} alt="" loading="lazy" />
          : placeholder(28)}
        <span className="val-x-shade" aria-hidden="true" />
        {manga.type && <PosterBadge color={tc} style={{ top: 8, left: 8 }}>{manga.type}</PosterBadge>}
        {manga.rating ? (
          <span title={myScoreHint(manga.rating)} style={{ position: 'absolute', bottom: 8, right: 8, display: 'inline-flex', alignItems: 'center', gap: 4, padding: '2px 8px', borderRadius: 999, background: C.veil, border: `1px solid ${rc}66`, color: rc, fontFamily: FONT.display, fontSize: 11, fontWeight: 700 }}>
            <StarIcon size={10} color={rc} /><span aria-hidden="true">{manga.rating}</span><span className="val-sr">My score: {myScoreHint(manga.rating)}</span>
          </span>
        ) : null}
        <span aria-hidden="true" style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: 3, background: 'rgba(255,255,255,0.08)' }}>
          {prog?.pct != null && <span style={{ display: 'block', height: '100%', width: `${prog.pct}%`, background: `linear-gradient(90deg, ${C.aurora}, ${C.primary})` }} />}
        </span>
      </div>
      <div style={{ marginTop: 9, padding: '0 2px', display: 'flex', flexDirection: 'column', gap: 6, minWidth: 0 }}>
        {canNavigate ? (
          <Link to={infoPath(manga.anilistId)} className="val-x-lcard-link val-x-card-title" style={{ fontSize: isCompact ? 13 : 14, textDecoration: 'none' }}>
            {manga.title}
          </Link>
        ) : (
          <span className="val-x-card-title" style={{ fontSize: isCompact ? 13 : 14 }}>{manga.title}</span>
        )}
        <span style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap', fontFamily: FONT.display, fontSize: 11, color: C.textMuted }}>
          <span style={{ color: C.primary, fontSize: 9.5, letterSpacing: '0.16em' }}>CH</span>
          {prog ? <span><span style={{ color: C.text, fontWeight: 700 }}>{prog.cur}</span><span style={{ color: C.textDim }}> / {prog.total ?? '?'}</span></span> : <span style={{ color: C.textDim }}>—</span>}
        </span>
        <span style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap', minWidth: 0 }}>
          <StatusChip status={manga.status} small />
          {behind != null && <BehindChip behind={behind} small />}
          <PendingSyncMark entry={manga} small />
        </span>
        {!canNavigate && (
          <span style={{ fontSize: 12, color: C.textDim, fontFamily: FONT.story, fontStyle: 'italic' }}>Edit only — no AniList link</span>
        )}
        {manga.customTags?.length > 0 && (
          <span style={{ ...FEATURE_VARS, display: 'flex', minWidth: 0 }}>
            <TagLine tags={manga.customTags} max={2} onTagClick={onTag} />
          </span>
        )}
      </div>
      <span style={{ position: 'absolute', top: 6, right: 6, zIndex: 2, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4 }}>
        <EditButton title={manga.title} onEdit={() => onEdit(manga)} size={isCompact ? 44 : 36} />
      </span>
    </div>
  )
}

// ── Sort + type filter sheet (glass) ─────────────────────────────────────────
const sheetLabel = {
  fontFamily: FONT.display, fontSize: 10, fontWeight: 700, letterSpacing: '0.24em',
  color: C.textDim, marginBottom: 10,
}

function FilterPopup({ sort, selectedTypes, onToggleType, onClose, isCompact }) {
  const { chain, isDefault, toggle, remove, reset } = sort
  const headingId = useId()
  const sortLabelId = useId()
  const typeLabelId = useId()
  const sheetRef  = useRef(null)

  // Focus moves to the active sort option, Escape closes, the page behind
  // stays put, and focus returns to the opener on close
  useDialog(sheetRef, onClose, () => sheetRef.current?.querySelector('[data-sort][aria-pressed="true"]'))

  const pill = {
    fontFamily: FONT.display, fontSize: 11, fontWeight: 600, letterSpacing: '0.1em',
    borderRadius: 999, padding: '0 16px', minHeight: 44, cursor: 'pointer',
    display: 'inline-flex', alignItems: 'center', gap: 7,
    WebkitTapHighlightColor: 'transparent', touchAction: 'manipulation',
  }

  return (
    <div
      onClick={e => e.target === e.currentTarget && onClose()}
      style={{
        position: 'fixed', inset: 0, zIndex: 9999,
        background: 'rgba(7,4,3,0.86)',
        // A sheet from the bottom on phones, a centred panel on desktop
        display: 'flex', alignItems: isCompact ? 'flex-end' : 'center', justifyContent: 'center',
        padding: isCompact ? 0 : 24,
      }}
    >
      <div
        ref={sheetRef} tabIndex={-1}
        role="dialog" aria-modal="true" aria-labelledby={headingId}
        style={{
          outline: 'none',
          position: 'relative', boxSizing: 'border-box',
          width: '100%', maxWidth: 480,
          background: `linear-gradient(180deg, ${C.surfaceHover}, ${C.surface} 45%)`,
          border: `1px solid ${C.borderGold}`, ...(isCompact ? { borderBottom: 'none' } : {}),
          borderRadius: isCompact ? '20px 20px 0 0' : 20,
          padding: isCompact ? '18px 20px calc(96px + env(safe-area-inset-bottom, 0px))' : '20px 22px 22px',
          boxShadow: `0 -24px 70px rgba(0,0,0,0.7), 0 0 50px ${C.gold}10`,
          maxHeight: '80vh', overflowY: 'auto',
          animation: 'val-rise .35s cubic-bezier(.16,1,.3,1)',
        }}
      >
        <Filigree color={C.gold} size={13} opacity={0.55} inset={8} />

        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
          <span style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <RuneStone rune="ᚱ" color={C.gold} size={26} />
            <span id={headingId} style={{ fontFamily: FONT.display, fontSize: 12, fontWeight: 700, letterSpacing: '0.26em', color: C.gold }}>
              SORT &amp; FILTER
            </span>
          </span>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            style={{
              width: 44, height: 44, borderRadius: '50%', display: 'grid', placeItems: 'center',
              background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.08)',
              color: C.textMuted, cursor: 'pointer', padding: 0, WebkitTapHighlightColor: 'transparent',
            }}
          ><CloseIcon size={15} /></button>
        </div>

        <KnotRule color={C.gold} style={{ marginBottom: 16 }} />

        <div id={sortLabelId} style={{ ...sheetLabel, marginBottom: 6 }}>SORT BY</div>
        <p style={{ margin: '0 0 12px', fontFamily: FONT.story, fontStyle: 'italic', fontSize: 14.5, color: C.textDim, lineHeight: 1.35 }}>
          {isDefault
            ? 'Tap one to sort by it. Tap more to sort within it (up to 3).'
            : chain.length < 3
              ? 'Tap another to sort within this order. Tap a numbered one to reverse it.'
              : 'Tap a numbered one to reverse it.'}
        </p>
        <div role="group" aria-labelledby={sortLabelId} style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 14 }}>
          {SORT_OPTIONS.map(opt => {
            const level  = chain.findIndex(s => s.key === opt.key)
            const active = level >= 0
            const dir    = active ? chain[level].dir : null
            return (
              <button
                key={opt.key}
                type="button"
                data-sort=""
                onClick={() => toggle(opt.key)}
                aria-pressed={active}
                aria-label={sortAria(opt.label, opt.key, chain)}
                style={{
                  ...pill,
                  color: active ? C.bg : C.textMuted,
                  background: active ? C.primary : 'rgba(255,255,255,0.03)',
                  border: `1px solid ${active ? C.primary : 'rgba(255,255,255,0.1)'}`,
                  boxShadow: active ? `0 0 16px ${C.primary}44` : 'none',
                  paddingLeft: active && chain.length > 1 ? 10 : 16,
                }}
              >
                {active && chain.length > 1 && (
                  <span aria-hidden="true" style={{
                    display: 'inline-grid', placeItems: 'center', width: 18, height: 18, borderRadius: '50%',
                    fontSize: 10, fontWeight: 700, color: C.primary, background: C.bg,
                  }}>{level + 1}</span>
                )}
                {opt.label}
                {active && <ArrowIcon dir={dir} size={12} />}
                {active && <span style={{ fontFamily: FONT.story, fontStyle: 'italic', fontSize: 13, letterSpacing: 0, fontWeight: 600 }}>{sortDirLabel(opt.key, dir)}</span>}
              </button>
            )
          })}
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', marginBottom: 22 }}>
          {!isDefault && chain.length > 1 && (
            <button type="button" onClick={() => remove(chain[chain.length - 1].key)} style={{
              ...pill, color: C.textMuted, background: 'transparent', border: '1px solid rgba(255,255,255,0.12)',
            }}>
              Drop level {chain.length}
            </button>
          )}
          {!isDefault && (
            <button type="button" onClick={reset} style={{
              ...pill, color: C.gold, background: C.goldSoft, border: `1px solid ${C.gold}55`,
            }}>
              <RereadIcon size={13} />
              Reset to Date Added
            </button>
          )}
        </div>

        <div id={typeLabelId} style={sheetLabel}>TYPE</div>
        <div role="group" aria-labelledby={typeLabelId} style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
          {TYPE_FILTERS.map(({ type, label }) => {
            const checked = selectedTypes.includes(type)
            const tc = TYPE_COLOR[type]
            return (
              <button
                key={type}
                type="button"
                onClick={() => onToggleType(type)}
                aria-pressed={checked}
                style={{
                  ...pill,
                  color: checked ? tc : C.textDim,
                  background: checked ? `${tc}14` : 'rgba(255,255,255,0.03)',
                  border: `1px solid ${checked ? tc + '66' : 'rgba(255,255,255,0.1)'}`,
                }}
              >
                <span aria-hidden="true" style={{
                  width: 16, height: 16, borderRadius: '50%', display: 'grid', placeItems: 'center',
                  background: checked ? tc : 'transparent', color: C.bg,
                  border: `1px solid ${checked ? tc : C.textDim}`,
                }}>
                  {checked && <CheckIcon size={10} />}
                </span>
                {label}
              </button>
            )
          })}
        </div>
      </div>
    </div>
  )
}

// ── Empty / error states ─────────────────────────────────────────────────────
// A short hint and one way forward: a filter that matches nothing can be
// cleared, an empty tab leads back to All, an empty list leads to Browse.
function EmptyNotice({ status, searchQuery, typeFiltered, listEmpty, tag, smartName, onClearFilter, onClearTag, onClearSmart, onShowAllTypes, onShowAll, compact }) {
  let message, action
  if (listEmpty) {
    message = 'Your list is empty — browse trending manhwa'
    action  = { label: 'Browse', to: pagePath('Browse') }
  } else if (searchQuery) {
    message = <>No titles match “{searchQuery}”{status !== 'All' ? ` in ${status}` : ''}</>
    action  = { label: 'Clear filter', onClick: onClearFilter }
  } else if (tag) {
    message = <>No titles tagged #{tag}{smartName ? ` in “${smartName}”` : status !== 'All' ? ` in ${status}` : ''}</>
    action  = { label: 'Clear tag', onClick: onClearTag }
  } else if (smartName) {
    message = <>Nothing in “{smartName}” right now</>
    action  = { label: 'Clear smart list', onClick: onClearSmart }
  } else if (typeFiltered) {
    message = 'No titles match the selected types'
    action  = { label: 'Show all types', onClick: onShowAllTypes }
  } else {
    message = status === 'Reading' ? 'Nothing being read right now' : `Nothing ${status === 'Plan to Read' ? 'planned to read' : status} yet`
    action  = { label: 'Back to All', onClick: onShowAll }
  }
  return <EmptyHint message={message} action={action} compact={compact} />
}

function EmptyState({ colSpan, ...props }) {
  return (
    <tr>
      <td colSpan={colSpan}>
        <EmptyNotice {...props} />
      </td>
    </tr>
  )
}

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

  // Gap check actions keep the shared list in step, so My List updates at once
  const addGap = useCallback(async node => {
    try {
      const res = await axios.post('/api/media/manga', anilistPayload('manga', node))
      if (res?.data?._id) upsertCachedEntry(res.data)
      else if (user) await refreshMangaList(user)
    } catch (err) {
      // Already in the list (another tab or device): show the stored entry
      if (err.response?.status === 409) { if (user) await refreshMangaList(user).catch(() => {}); return }
      throw err
    }
  }, [user])
  const fixGapTotal = useCallback(async (entry, total) => {
    // The gap result may be older than your latest progress: use the live copy.
    const live = liveCachedEntry(entry)
    const id = await resolveEntryId(live)
    const chapters = { ...(live.chapters || {}), total, current: live.status === 'Completed' ? total : Math.min(live.chapters?.current ?? 0, total) }
    const res = await axios.put(`/api/media/manga/${id}`, { chapters })
    if (res?.data?._id) upsertCachedEntry(res.data)
    else upsertCachedEntry({ ...live, chapters })
  }, [])
  const gapNodeHref  = useCallback(node => infoHref('manga', node.id), [])
  const gapEntryHref = useCallback(entry => entryHref('manga', entry), [])
  const closeGaps    = useCallback(() => setGapsOpen(false), [])

  const filterLit = typesNarrowed || !sortIsDefault

  const tabs = STATUS_TABS.map(tab => ({
    key: tab, label: tab, count: counts[tab] || 0,
    color: STATUS_CONFIG[tab].color, rune: STATUS_CONFIG[tab].rune,
  }))
  const listReady = !loading && !loadError && manga.length > 0

  return (
    <div style={{ minWidth: 0 }}>
      <style>{`
        .val-ml-th:hover { color: ${C.text} !important; }
        .val-ml-th-hint { opacity: .35; transition: opacity .2s; }
        .val-ml-th:hover .val-ml-th-hint, .val-ml-th:focus-visible .val-ml-th-hint { opacity: 1; }
        .val-ml-row:hover td, .val-ml-row:focus-visible td, .val-ml-row:has(.val-ml-link:focus-visible) td { background: rgba(38,26,19,0.55); }
        .val-ml-row:hover .val-ml-title, .val-ml-row:focus-visible .val-ml-title, .val-ml-row:has(.val-ml-link:focus-visible) .val-ml-title { color: ${C.text} !important; }
        .val-ml-link::after { content: ''; position: absolute; inset: 0; }
        .val-root .val-ml-link:focus-visible { outline: none; }
        .val-root .val-ml-row:has(.val-ml-link:focus-visible) td:first-child { box-shadow: inset 2px 0 0 ${C.gold}; }
        .val-ml-gem { opacity: .3; transition: opacity .25s; }
        .val-ml-row:hover .val-ml-gem, .val-ml-row:focus-visible .val-ml-gem, .val-ml-row:has(.val-ml-link:focus-visible) .val-ml-gem { opacity: 1; }
        .val-ml-thumb img { transition: transform .5s cubic-bezier(.16,1,.3,1); }
        .val-ml-row.is-link:hover .val-ml-thumb img { transform: scale(1.08); }
        .val-ml-edit { transition: background .2s, border-color .2s, box-shadow .2s; }
        .val-ml-edit:hover { background: ${C.goldSoft} !important; border-color: ${C.gold}aa !important; box-shadow: 0 0 14px ${C.gold}33; }
        .val-root .val-ml-row:focus-visible { outline-offset: -2px; }
        .val-ml-card { transition: transform .2s ease; }
        .val-ml-card:active:not(:has(.val-ml-edit:active)) { transform: scale(.985); }
        .val-root .val-ml-card:has(.val-ml-card-link:focus-visible) { outline: 2px solid var(--val-gold); outline-offset: 3px; }
        .val-root .val-ml-card-link:focus-visible { outline: none; }
        .val-ml-spin { animation: val-ml-turn 6s linear infinite; }
        @keyframes val-ml-turn { to { transform: rotate(360deg); } }
        @media (prefers-reduced-motion: reduce) {
          .val-ml-card, .val-ml-thumb img { transition: none; }
          .val-ml-spin { animation: none; }
        }
      `}</style>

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
      {loading ? (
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
            {filtered.map(m => (
              <GridCard key={m._id} manga={m} onEdit={openEdit} onTag={setTagFilter} behind={behindOf(m, latest)} isCompact={isCompact} />
            ))}
          </div>
        )
      ) : isCompact ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 14 }}>
          {filtered.length === 0 ? (
            <EmptyNotice {...emptyProps} compact />
          ) : (
            filtered.map(m => (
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
                    <HeaderCell key={col.key} col={col} chain={sortChain} onSort={toggleSort} />
                  ))}
                </tr>
              </thead>
              <tbody>
                {filtered.length === 0
                  ? <EmptyState {...emptyProps} colSpan={columns.length} />
                  : filtered.map((m, i) => (
                      <MangaRow key={m._id} manga={m} index={i} onNavigate={onNavigate} onEdit={openEdit} narrow={narrow} behind={behindOf(m, latest)} onTag={setTagFilter} />
                    ))
                }
              </tbody>
            </table>
          </div>
        </div>
      )}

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
