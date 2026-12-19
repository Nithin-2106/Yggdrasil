// client/src/pages/Midgard/MyList.jsx
import { useState, useEffect, useMemo, useRef, useCallback, useId } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { useIsCompact } from '../../hooks/useMediaQuery'
import { C, FONT, STATUS_COLOR, TYPE_COLOR } from './theme'
import { SerpentEmblem, Filigree, RuneStone, KnotRule } from './ornaments'
import { clickable } from './a11y'
import EntryModal from './EntryModal'
import { API, STATUSES, episodeProgress, entryMatches, infoPath, MID_NAV, kindOf, progressLabel, myRatingColor } from './entryShared'
import { tmdbPosterProps, ratingLabel } from '../../utils/display'
import RelTime from './RelTime'
import EmptyHint from './EmptyHint'
import InfoLink from './InfoLink'
import { usePageTitle } from '../../hooks/usePageTitle'
import { useDialog } from './useDialog'
import { useMyList } from './myListStore'
import { QuickMenu } from './QuickActions'
import PendingSyncMark from './PendingSync'
import { useSortChain, compareByChain } from '../../hooks/useSortChain'
import SortChainBar from '../../components/SortChainBar'
import { TagLine } from '../../components/Tags'
import { SmartListBar } from '../../components/SmartLists'
import GapsDialog from '../../components/GapsDialog'
import { themeVars, infoHref, entryHref } from '../../components/featureTheme'
import { normaliseTag, hasTag } from '../../utils/tags'
import { matchesRules, useSmartLists } from '../../utils/smartLists'
import { openPickForMe } from '../../utils/globalUi'
import axios from 'axios'
import { runDramaGaps } from './dramaGaps'
import ListGrid, { ListViewToggle } from './ListGrid'
import { useListView } from './listView'

// Smart-list rules match either the origin (type) or the format
const SMART_FORMATS = ['Kdrama', 'Cdrama', 'Jdrama', 'Series', 'Movie', 'Special']

const STATUS_TABS = ['All', 'Watching', 'Completed', 'Plan to Watch', 'On Hold', 'Dropped']

// Same runes as the Info page's status chips. On Hold uses Isa (ice).
const STATUS_CONFIG = {
  'All':           { color: C.gold,                         rune: 'ᚨ' },
  'Watching':      { color: STATUS_COLOR.Watching,          rune: 'ᚹ' },
  'Completed':     { color: STATUS_COLOR.Completed,         rune: 'ᚲ' },
  'Plan to Watch': { color: STATUS_COLOR['Plan to Watch'],  rune: 'ᛈ' },
  'On Hold':       { color: STATUS_COLOR['On Hold'],        rune: 'ᛁ' },
  'Dropped':       { color: STATUS_COLOR.Dropped,           rune: 'ᛞ' },
}

const TYPE_COUNTRY = { Kdrama: 'Korea', Cdrama: 'China', Jdrama: 'Japan' }

const COUNTRY_FILTERS = [
  { type: 'Kdrama', label: 'Korean' },
  { type: 'Cdrama', label: 'Chinese' },
  { type: 'Jdrama', label: 'Japanese' },
]
const ALL_COUNTRY_TYPES = COUNTRY_FILTERS.map(c => c.type)

// Everything the list can be sorted by (the phone sheet lists them all;
// on desktop they're the column headers plus "Date added").
const SORT_OPTIONS = [
  { key: 'createdAt',     label: 'Date Added' },
  { key: 'title',         label: 'Title' },
  { key: 'country',       label: 'Country' },
  { key: 'rating',        label: 'My Score' },
  { key: 'year',          label: 'Year' },
  { key: 'dateCompleted', label: 'Date Completed' },
  { key: 'format',        label: 'Format' },
  { key: 'progress',      label: 'Progress' },
  { key: 'rewatchCount',  label: 'Times Watched' },
  { key: 'updatedAt',     label: 'Last Updated' },
]
const SORT_LABELS = Object.fromEntries(SORT_OPTIONS.map(o => [o.key, o.label]))

// The poster thumbnail sits inside the Title cell.
const COLUMNS = [
  { key: 'index',         label: '#',             sortable: false, width: '56px',  align: 'center' },
  { key: 'title',         label: 'Title',         sortable: true,  width: 'auto',  align: 'left'   },
  { key: 'country',       label: 'Country',       sortable: true,  width: '128px', align: 'center' },
  { key: 'year',          label: 'Year',          sortable: true,  width: '84px',  align: 'center' },
  { key: 'dateCompleted', label: 'Completed',     sortable: true,  width: '136px', align: 'left'   },
  { key: 'format',        label: 'Format',        sortable: true,  width: '108px', align: 'center' },
  { key: 'progress',      label: 'Progress',      sortable: true,  width: '124px', align: 'center' },
  { key: 'rewatchCount',  label: 'Times Watched', sortable: true,  width: '150px', align: 'center' },
  { key: 'rating',        label: 'My Score',      sortable: true,  width: '150px', align: 'center' },
]

const TOTAL_COLUMNS = COLUMNS.length
const SORT_KEYS = new Set([...SORT_OPTIONS.map(o => o.key), ...COLUMNS.filter(c => c.sortable).map(c => c.key)])
// Text columns read A→Z first; dates, scores, counts and years start with
// the newest / highest.
const ASC_FIRST = new Set(['title', 'country', 'format'])
const defaultDir = key => (ASC_FIRST.has(key) ? 'asc' : 'desc')
const DEFAULT_CHAIN = [{ key: 'createdAt', dir: 'desc' }]

// How each direction reads in the "Sorted by" strip and the phone sheet
function dirLabel(key, dir) {
  const asc = dir === 'asc'
  switch (key) {
    case 'title': case 'country': case 'format': return asc ? 'A → Z' : 'Z → A'
    case 'rating':        return asc ? 'low → high' : 'high → low'
    case 'rewatchCount':  return asc ? 'fewest first' : 'most first'
    case 'progress':      return asc ? 'least first' : 'furthest first'
    default:              return asc ? 'oldest first' : 'newest first' // years and dates
  }
}

// The value a column sorts by; null when the entry has none (those always
// sink to the bottom, whichever way the column is sorted).
const time = v => (v ? new Date(v).getTime() || null : null)
function sortValue(d, key) {
  switch (key) {
    case 'title':         return (d.title || '').trim() || null
    case 'country':       return TYPE_COUNTRY[d.type] || null
    case 'rating':        return Number(d.rating) || null
    case 'rewatchCount':  return d.rewatchCount == null ? null : Number(d.rewatchCount) || 0
    case 'dateCompleted': return time(d.dateCompleted)
    case 'year':          return Number(d.year) || null
    case 'createdAt':     return time(d.createdAt)
    case 'updatedAt':     return time(d.updatedAt || d.createdAt)
    case 'format':        return d.format || (kindOf(d) === 'movie' ? 'Movie' : null)
    case 'progress': {
      // Share of the episodes watched (films and unknown totals have none)
      if (kindOf(d) === 'movie') return null
      const ep = episodeProgress(d.episodes)
      return ep.hasTotal ? ep.current / ep.total : null
    }
    default:              return null
  }
}

// Ties at every level: title A→Z, then the most recently added
const titleCollator = new Intl.Collator(undefined, { sensitivity: 'base', numeric: true })
function tieBreak(a, b) {
  return titleCollator.compare(a.title || '', b.title || '') || (time(b.createdAt) || 0) - (time(a.createdAt) || 0)
}

function getCountry(drama) {
  return TYPE_COUNTRY[drama.type] || '—'
}

function formatDate(iso) {
  if (!iso) return '—'
  return new Date(iso).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'UTC' })
}

function emptyMessage(status, searchQuery, countryFiltered = false) {
  if (searchQuery) return `No results for "${searchQuery}"${countryFiltered ? ' in the selected countries' : ''}`
  if (countryFiltered) {
    return status === 'All'
      ? 'No entries match the selected countries'
      : `Nothing under "${status}" in the selected countries`
  }
  if (status === 'All') return 'No entries yet in this realm'
  return `Nothing under "${status}" yet`
}

// The user's own score: the colour scale every realm shares
const scoreColor = myRatingColor

// Empty status tabs, in plain words ("Nothing On Hold")
const EMPTY_TAB_TITLE = {
  'Watching':      'Nothing being watched',
  'Completed':     'Nothing completed yet',
  'Plan to Watch': 'Nothing planned yet',
  'On Hold':       'Nothing On Hold',
  'Dropped':       'Nothing dropped',
}

const srOnly = {
  position: 'absolute', width: 1, height: 1, padding: 0, margin: -1,
  overflow: 'hidden', clip: 'rect(0 0 0 0)', whiteSpace: 'nowrap', border: 0,
}

const glass = {
  position: 'relative', borderRadius: 16,
  background: 'linear-gradient(180deg, rgba(21,35,46,0.72), rgba(14,24,32,0.6))',
  border: '1px solid rgba(255,255,255,0.07)',
  boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.05), 0 18px 50px rgba(0,0,0,0.35)',
}

// Pill buttons in the toolbar under the tabs (Pick one for me, Find gaps)
const toolBtn = {
  display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 8,
  minHeight: 44, padding: '0 16px', borderRadius: 999, boxSizing: 'border-box',
  fontFamily: FONT.display, fontSize: 10.5, fontWeight: 700, letterSpacing: '0.16em', textTransform: 'uppercase',
  cursor: 'pointer', whiteSpace: 'nowrap',
  WebkitTapHighlightColor: 'transparent', touchAction: 'manipulation',
}

const placeholder = (size = 18) => (
  <div style={{
    width: '100%', height: '100%', display: 'grid', placeItems: 'center',
    background: `radial-gradient(circle at 50% 40%, ${C.surfaceHover}, ${C.bg})`,
  }}>
    <SerpentEmblem size={size} color={C.textDim} strokeWidth={1.2} />
  </div>
)

// ── Icons ─────────────────────────────────────────────────────────────────────
const svgBase = { fill: 'none', stroke: 'currentColor', strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true }

function SearchIcon({ size = 15, color }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" {...svgBase} stroke={color} strokeWidth="1.8">
      <circle cx="10.5" cy="10.5" r="6.5" /><path d="M15.5 15.5L21 21" />
    </svg>
  )
}

function CloseIcon({ size = 14 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" {...svgBase} strokeWidth="2">
      <path d="M6 6l12 12M18 6L6 18" />
    </svg>
  )
}

function SortIcon({ size = 18 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" {...svgBase} strokeWidth="1.8">
      <path d="M4 7h16M7 12h10M10 17h4" />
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

function RewatchIcon({ size = 13 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" {...svgBase} strokeWidth="1.9">
      <path d="M20 12a8 8 0 1 1-2.3-5.6M20 4v5h-5" />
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

function PencilIcon({ size = 15 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" {...svgBase} strokeWidth="1.8">
      <path d="M4 20h4L19 9l-4-4L4 16v4z" /><path d="M13.5 6.5l4 4" />
    </svg>
  )
}

// Explicit edit control on each row/card. Stops the click (and Enter/Space,
// which the row's key handler would otherwise swallow) from reaching the row.
function EditButton({ drama, onEdit, size }) {
  return (
    <button
      type="button"
      className="mid-ml-edit"
      aria-label={`Edit ${drama.title}`}
      title="Edit entry"
      onClick={e => { e.stopPropagation(); onEdit(drama) }}
      onKeyDown={e => e.stopPropagation()}
      style={{
        width: size, height: size, flexShrink: 0, borderRadius: '50%',
        display: 'grid', placeItems: 'center', padding: 0,
        background: 'rgba(9,16,21,0.7)', border: `1px solid ${C.borderGold}`,
        color: C.gold, cursor: 'pointer',
        WebkitTapHighlightColor: 'transparent', touchAction: 'manipulation',
      }}
    >
      <PencilIcon size={size >= 44 ? 17 : 15} />
    </button>
  )
}

function DiceIcon({ size = 15 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" {...svgBase} strokeWidth="1.8" style={{ flexShrink: 0 }}>
      <rect x="4" y="4" width="16" height="16" rx="3.5" />
      <circle cx="9" cy="9" r="1.1" fill="currentColor" stroke="none" />
      <circle cx="15" cy="15" r="1.1" fill="currentColor" stroke="none" />
      <circle cx="15" cy="9" r="1.1" fill="currentColor" stroke="none" />
      <circle cx="9" cy="15" r="1.1" fill="currentColor" stroke="none" />
    </svg>
  )
}

// A chain with a missing link: the gap check
function GapIcon({ size = 15 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" {...svgBase} strokeWidth="1.8" style={{ flexShrink: 0 }}>
      <path d="M9.5 14.5l-2 2a3.2 3.2 0 0 1-4.5-4.5l2-2a3.2 3.2 0 0 1 4.5 0" />
      <path d="M14.5 9.5l2-2a3.2 3.2 0 0 1 4.5 4.5l-2 2a3.2 3.2 0 0 1-4.5 0" />
      <path d="M12 4v2M12 18v2M4 12h1.5M18.5 12H20" opacity=".55" />
    </svg>
  )
}

function CheckIcon({ size = 12 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" {...svgBase} strokeWidth="2.4">
      <path d="M5 12.5l4.5 4.5L19 7.5" />
    </svg>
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

function FormatBadge({ format, type }) {
  if (!format) return <span style={{ color: C.textDim, fontFamily: FONT.display }}>—</span>
  const fc = TYPE_COLOR[type] || C.primary
  return (
    <span style={{
      display: 'inline-block', fontSize: 10, fontWeight: 600, letterSpacing: '0.14em', color: fc,
      padding: '4px 11px', borderRadius: 999, border: `1px solid ${fc}55`, background: `${fc}12`,
      fontFamily: FONT.display, whiteSpace: 'nowrap',
    }}>{format}</span>
  )
}

function CountryPill({ drama }) {
  const country = getCountry(drama)
  if (country === '—') return <span style={{ color: C.textDim, fontFamily: FONT.display }}>—</span>
  const tc = TYPE_COLOR[drama.type] || C.textMuted
  return (
    <span style={{
      display: 'inline-flex', alignItems: 'center', gap: 6,
      fontSize: 10, fontWeight: 600, letterSpacing: '0.14em', color: tc,
      padding: '4px 11px', borderRadius: 999, border: `1px solid ${tc}44`, background: `${tc}10`,
      fontFamily: FONT.display, whiteSpace: 'nowrap',
    }}>
      <span aria-hidden="true" style={{ width: 5, height: 5, borderRadius: '50%', background: tc }} />
      {country}
    </span>
  )
}

// Small dark-glass badge that sits on posters (as on the Dashboard).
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
  const label  = ratingLabel(rating)
  return (
    <div role="img" title={label} style={{ display: 'flex', alignItems: 'center', gap: 8, justifyContent: 'center' }} aria-label={`${rating} out of 10, ${label}`}>
      <div style={{ display: 'flex', gap: 2 }}>
        {Array.from({ length: 5 }, (_, i) => <StarIcon key={i} size={12} color={color} filled={i < filled} />)}
      </div>
      <span style={{ fontFamily: FONT.display, fontSize: 15, fontWeight: 700, color, textShadow: `0 0 12px ${color}55`, minWidth: 22, textAlign: 'left' }}>
        {rating}
      </span>
    </div>
  )
}

// Midgard shows rewatches as "N×", and a dash when there are none.
function RewatchDisplay({ count }) {
  if (!count) {
    return <span style={{ color: C.textDim, fontSize: 14, fontFamily: FONT.display }}>—</span>
  }
  return (
    <span style={{
      display: 'inline-flex', alignItems: 'center', gap: 6,
      fontFamily: FONT.display, fontSize: 14, fontWeight: 700, color: C.gold,
    }}>
      <span style={{ opacity: 0.75, display: 'inline-flex' }}><RewatchIcon size={13} /></span>
      {count}×
    </span>
  )
}

// Episode progress: "S2 · Ep 5/16" (a tracked season), "Ep 8/16", "Ep 8"
// (total unknown) or "—" (none, and films).
function progressText(drama) {
  return progressLabel(drama)
}

function ProgressDisplay({ drama }) {
  const text = progressText(drama)
  if (!text) return <span style={{ color: C.textDim, fontSize: 14, fontFamily: FONT.display }}>—</span>
  const ep = episodeProgress(drama.episodes)
  return (
    <span style={{ display: 'inline-flex', flexDirection: 'column', alignItems: 'center', gap: 6 }}>
      <span style={{ fontFamily: FONT.display, fontSize: 13, fontWeight: 600, color: C.textMuted, letterSpacing: '0.06em', whiteSpace: 'nowrap' }}>{text}</span>
      {ep.pct != null && (
        <span aria-hidden="true" style={{ width: 72, height: 3, borderRadius: 3, background: 'rgba(255,255,255,0.07)', overflow: 'hidden' }}>
          <span style={{ display: 'block', height: '100%', width: `${ep.pct}%`, borderRadius: 3, background: `linear-gradient(to right, ${C.aurora}, ${C.primary})` }} />
        </span>
      )}
    </span>
  )
}

// ── Table header cell ─────────────────────────────────────────────────────────
// A sortable column in the sort chain shows its arrow and, when the list
// is sorted by more than one column, its level (1 = primary). aria-sort
// goes on the primary column only.
function LevelBadge({ n }) {
  return (
    <span aria-hidden="true" style={{
      display: 'inline-grid', placeItems: 'center', width: 16, height: 16, borderRadius: '50%',
      fontSize: 9.5, fontWeight: 700, letterSpacing: 0, color: C.bg, background: C.gold,
    }}>{n}</span>
  )
}

function HeaderCell({ col, chain, onSort }) {
  const level = col.sortable ? chain.findIndex(s => s.key === col.key) : -1
  const isActive = level >= 0
  const sortDir = isActive ? chain[level].dir : null
  const multi = chain.length > 1
  const ariaSort = col.sortable
    ? (level === 0 ? (sortDir === 'asc' ? 'ascending' : 'descending') : isActive ? undefined : 'none')
    : undefined
  const buttonLabel = isActive
    ? `${col.label}: ${multi ? `sort level ${level + 1}, ` : ''}${dirLabel(col.key, sortDir)}. Click to reverse.`
    : `Sort by ${col.label}${chain.length && !(chain.length === 1 && chain[0].key === 'createdAt') ? ' as the next level' : ''}`
  const labelStyle = {
    fontFamily: FONT.display, fontSize: 10.5, letterSpacing: '0.24em', fontWeight: 700, textTransform: 'uppercase',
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
          className="mid-ml-th"
          onClick={() => onSort(col.key)}
          aria-label={buttonLabel}
          title={isActive ? `${dirLabel(col.key, sortDir)} (click to reverse)` : 'Click to sort; click another column to sort within it'}
          style={{
            ...labelStyle,
            width: '100%', minHeight: 50, padding: '0 16px',
            display: 'flex', alignItems: 'center', gap: 7,
            justifyContent: col.align === 'center' ? 'center' : 'flex-start',
            color: isActive ? C.gold : C.textMuted,
            background: 'transparent', border: 'none', cursor: 'pointer',
          }}
        >
          {col.label}
          {isActive && multi && <LevelBadge n={level + 1} />}
          <span className={isActive ? undefined : 'mid-ml-th-hint'} style={{ display: 'inline-flex', color: isActive ? C.gold : C.textDim }}>
            {isActive ? <ArrowIcon dir={sortDir} size={12} /> : <SortBothIcon size={12} />}
          </span>
        </button>
      ) : (
        <span style={{ ...labelStyle, display: 'block', padding: '0 16px', lineHeight: '50px', color: C.textDim }}>{col.label}</span>
      )}
    </th>
  )
}

// ── Drama row (desktop table) ─────────────────────────────────────────────────
function DramaRow({ drama, index, onOpen, onEdit, onTag }) {
  const kind = kindOf(drama)
  const sc = STATUS_COLOR[drama.status] || C.textMuted
  const canNavigate = !!drama.tmdbId

  const td = { padding: '12px 16px', borderBottom: '1px solid rgba(255,255,255,0.05)', verticalAlign: 'middle' }

  // Linked rows: the poster + title is a real link (middle-click, new tab,
  // keyboard focus); a plain click anywhere else on the row opens it too.
  // Rows without a TMDB link open the editor instead of being dead.
  const rowProps = canNavigate
    ? {
        onClick: e => {
          if (e.defaultPrevented || e.target.closest('a, button')) return
          onOpen(drama)
        },
      }
    : { ...clickable(() => onEdit(drama)), 'aria-label': `Edit ${drama.title}` }

  return (
    <tr
      className={canNavigate ? 'mid-ml-row mid-ml-row-nav' : 'mid-ml-row'}
      {...rowProps}
      style={{ '--sc': sc, cursor: 'pointer' }}
    >
      {/* # with the status gem on the left edge */}
      <td style={{ ...td, textAlign: 'center', position: 'relative' }}>
        <span aria-hidden="true" className="mid-ml-gem" style={{ position: 'absolute', left: 0, top: '22%', bottom: '22%', width: 2, borderRadius: 2, background: sc, boxShadow: `0 0 10px ${sc}` }} />
        <span style={{ fontFamily: FONT.display, fontSize: 13, color: C.textDim }}>{index + 1}</span>
      </td>

      {/* Poster + title + status */}
      <td style={td}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 16, minWidth: 0 }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6, minWidth: 0, flex: 1 }}>
          <InfoLink
            id={canNavigate ? drama.tmdbId : null}
            kind={kind}
            aria-label={canNavigate ? drama.title : undefined}
            className="mid-ml-link"
            style={{ display: 'flex', alignItems: 'center', gap: 16, minWidth: 0, flex: 1, borderRadius: 8 }}
          >
          <div className="mid-ml-thumb" style={{
            width: 46, height: 66, flexShrink: 0, borderRadius: 8, overflow: 'hidden',
            background: C.surface, border: '1px solid rgba(255,255,255,0.08)',
            boxShadow: '0 6px 16px rgba(0,0,0,0.45)',
          }}>
            {drama.coverImage
              ? <img {...tmdbPosterProps(drama.coverImage, '46px')} alt="" loading="lazy" decoding="async" style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
              : placeholder(16)
            }
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 7, minWidth: 0, flex: 1 }}>
            <span className="mid-ml-title" style={{
              fontSize: 15, fontWeight: 600, lineHeight: 1.3, color: C.textMuted,
              overflow: 'hidden', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical',
            }}>
              {drama.title}
            </span>
            {!canNavigate && (
              <span style={{ fontSize: 13, color: C.textDim, fontFamily: FONT.story, fontStyle: 'italic' }}>
                Edit only — no TMDB link
              </span>
            )}
            <span style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
              <StatusChip status={drama.status} />
              <RelTime date={drama.createdAt} style={{ fontSize: 11.5, color: C.textDim, fontFamily: FONT.display, letterSpacing: '0.03em', whiteSpace: 'nowrap' }} />
              {drama.pendingSync && <PendingSyncMark />}
            </span>
          </div>
          </InfoLink>
          {drama.customTags?.length > 0 && (
            <span className="mid-ml-tags" style={{ ...themeVars(C), paddingLeft: 62, minWidth: 0 }}>
              <TagLine tags={drama.customTags} max={3} onTagClick={onTag} />
            </span>
          )}
          </div>
          <QuickMenu entry={drama} disc={32} hit={36} solid />
          <EditButton drama={drama} onEdit={onEdit} size={36} />
        </div>
      </td>

      <td style={{ ...td, textAlign: 'center' }}>
        <CountryPill drama={drama} />
      </td>

      <td style={{ ...td, textAlign: 'center' }}>
        <span style={{ fontFamily: FONT.display, fontSize: 14, color: drama.year ? C.textMuted : C.textDim }}>{drama.year || '—'}</span>
      </td>

      <td style={td}>
        <span style={{ fontSize: 13, color: drama.dateCompleted ? C.textMuted : C.textDim, fontFamily: FONT.display, letterSpacing: '0.03em', whiteSpace: 'nowrap' }}>
          {formatDate(drama.dateCompleted)}
        </span>
      </td>

      <td style={{ ...td, textAlign: 'center' }}>
        <FormatBadge format={drama.format} type={drama.type} />
      </td>

      <td style={{ ...td, textAlign: 'center' }}>
        <ProgressDisplay drama={drama} />
      </td>

      <td style={{ ...td, textAlign: 'center' }}>
        <RewatchDisplay count={drama.rewatchCount} />
      </td>

      <td style={{ ...td, textAlign: 'center' }}>
        <ScoreDisplay rating={drama.rating} />
      </td>
    </tr>
  )
}

// ── Status tab (rune chip) ────────────────────────────────────────────────────
function StatusTab({ label, count, active, onClick, isCompact }) {
  const { color, rune } = STATUS_CONFIG[label] || STATUS_CONFIG.All
  return (
    <button
      type="button"
      className="mid-ml-tab"
      onClick={onClick}
      aria-pressed={active}
      style={{
        display: 'inline-flex', alignItems: 'center', gap: 8, flexShrink: 0,
        minHeight: isCompact ? 44 : 40, padding: isCompact ? '0 14px' : '0 16px', borderRadius: 999,
        fontFamily: FONT.display, fontSize: 11, fontWeight: 600, letterSpacing: '0.1em', whiteSpace: 'nowrap',
        color: active ? C.bg : color,
        background: active ? color : `${color}10`,
        border: `1px solid ${active ? color : color + '40'}`,
        boxShadow: active ? `0 0 18px ${color}55` : 'none',
        cursor: 'pointer',
        WebkitTapHighlightColor: 'transparent', touchAction: 'manipulation',
      }}
    >
      <span aria-hidden="true" style={{ fontSize: 13, lineHeight: 1 }}>{rune}</span>
      {label}
      {count > 0 && (
        <span style={{
          fontSize: 10, fontWeight: 700, letterSpacing: '0.04em', lineHeight: 1,
          padding: '3px 7px', borderRadius: 999, minWidth: 12, textAlign: 'center',
          color,
          background: active ? C.bg : `${color}1c`,
          border: `1px solid ${active ? C.bg : color + '33'}`,
        }}>
          {count}
        </span>
      )}
    </button>
  )
}

// ── Search field (navbar pill style) ─────────────────────────────────────────
function FilterField({ value, onChange, isCompact }) {
  const [focused, setFocused] = useState(false)
  return (
    <div style={{ position: 'relative', display: 'flex', alignItems: 'center', flex: isCompact ? 1 : 'none', minWidth: 0 }}>
      <span style={{ position: 'absolute', left: isCompact ? 15 : 13, top: '50%', transform: 'translateY(-50%)', display: 'flex', pointerEvents: 'none' }}>
        <SearchIcon size={isCompact ? 17 : 15} color={focused ? C.primary : C.textMuted} />
      </span>
      <input
        type="search"
        className="mid-ml-search"
        aria-label="Filter your list by title"
        placeholder="Filter by title…"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        inputMode="search"
        enterKeyHint="search"
        autoComplete="off"
        autoCorrect="off"
        spellCheck="false"
        style={{
          paddingLeft: isCompact ? 42 : 36, paddingRight: value ? 44 : 16,
          height: isCompact ? 46 : 38,
          width: isCompact ? '100%' : 230,
          boxSizing: 'border-box',
          background: focused ? 'rgba(14,24,32,0.95)' : 'rgba(9,16,21,0.7)',
          border: `1px solid ${focused ? C.primary + '88' : C.borderPrimary}`,
          borderRadius: 999,
          color: C.text, fontSize: isCompact ? 16 : 15, fontFamily: FONT.story, fontStyle: 'italic',
          outline: 'none',
          boxShadow: focused ? `0 0 0 3px ${C.primary}1a, 0 0 22px ${C.primary}22` : 'none',
          WebkitAppearance: 'none',
        }}
      />
      {value && (
        <button
          type="button"
          onClick={() => onChange('')}
          aria-label="Clear filter"
          style={{
            position: 'absolute', right: isCompact ? 1 : 3, top: '50%', transform: 'translateY(-50%)',
            width: isCompact ? 44 : 32, height: isCompact ? 44 : 32, borderRadius: '50%',
            display: 'grid', placeItems: 'center',
            background: 'none', border: 'none', color: C.textMuted, cursor: 'pointer', padding: 0,
            WebkitTapHighlightColor: 'transparent',
          }}
        >
          <CloseIcon size={isCompact ? 15 : 13} />
        </button>
      )}
    </div>
  )
}

// ── Mobile card ───────────────────────────────────────────────────────────────
function MobileDramaCard({ drama, onEdit, onTag }) {
  const sc = STATUS_COLOR[drama.status] || C.textMuted
  const tc = TYPE_COLOR[drama.type] || C.textMuted
  const canNavigate = !!drama.tmdbId
  const rewatches = drama.rewatchCount || 0
  const rc = drama.rating ? scoreColor(drama.rating) : C.textDim
  const country = TYPE_COUNTRY[drama.type]

  // The card body is the link (or, with no TMDB link, opens the editor); the
  // Edit button sits beside it, never inside it.
  return (
    <div
      className="mid-ml-card"
      style={{
        position: 'relative', overflow: 'hidden',
        display: 'flex', gap: 4, padding: '10px 8px 10px 10px',
        borderRadius: 14,
        background: `linear-gradient(90deg, ${sc}10, rgba(21,35,46,0.62) 38%, rgba(14,24,32,0.5))`,
        border: '1px solid rgba(255,255,255,0.06)',
        boxShadow: '0 8px 22px rgba(0,0,0,0.35)',
        cursor: 'pointer',
        WebkitTapHighlightColor: 'transparent', touchAction: 'manipulation',
      }}
    >
      <span aria-hidden="true" style={{ position: 'absolute', left: 0, top: '18%', bottom: '18%', width: 2, borderRadius: 2, background: sc, boxShadow: `0 0 10px ${sc}` }} />

      <div style={{ display: 'flex', flexDirection: 'column', gap: 8, flex: 1, minWidth: 0 }}>
      <InfoLink
        id={canNavigate ? drama.tmdbId : null}
        kind={kindOf(drama)}
        onActivate={() => onEdit(drama)}
        className="mid-ml-card-link"
        aria-label={canNavigate ? drama.title : `Edit ${drama.title}`}
        style={{ display: 'flex', gap: 12, flex: 1, minWidth: 0, borderRadius: 10, cursor: 'pointer', WebkitTapHighlightColor: 'transparent' }}
      >
      <div style={{
        width: 72, height: 104, flexShrink: 0, position: 'relative',
        borderRadius: 10, overflow: 'hidden', background: C.surface,
        border: '1px solid rgba(255,255,255,0.08)',
      }}>
        {drama.coverImage
          ? <img {...tmdbPosterProps(drama.coverImage, '72px')} alt="" loading="lazy" decoding="async" style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
          : placeholder(22)
        }
        {country && (
          <>
            <div aria-hidden="true" style={{ position: 'absolute', inset: 0, background: 'linear-gradient(180deg, rgba(6,12,16,0.5), transparent 35%)' }} />
            <PosterBadge color={tc} style={{ top: 5, left: 5 }}>{country.toUpperCase()}</PosterBadge>
          </>
        )}
      </div>

      <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 6 }}>
        <span style={{
          fontSize: 14, fontWeight: 600, color: C.text, lineHeight: 1.3,
          display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden',
          overflowWrap: 'anywhere',
        }}>{drama.title}</span>

        <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap', fontFamily: FONT.display }}>
          {drama.rating ? (
            <span title={ratingLabel(drama.rating)} style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: 13, fontWeight: 700, color: rc }}>
              <StarIcon size={12} color={rc} />{drama.rating}
              <span style={srOnly}> out of 10, {ratingLabel(drama.rating)}</span>
            </span>
          ) : (
            <span style={{ fontSize: 12, color: C.textDim }}>—</span>
          )}
          {drama.format && <span style={{ fontSize: 11, color: tc, letterSpacing: '0.05em' }}>{drama.format}</span>}
          {drama.year && <span style={{ fontSize: 11, color: C.textDim }}>{drama.year}</span>}
          {rewatches > 0 && (
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: 11, fontWeight: 700, color: C.gold }}>
              <RewatchIcon size={12} />{rewatches}×
            </span>
          )}
        </div>

        {progressText(drama) && (
          <span style={{ fontSize: 11, color: C.textMuted, fontFamily: FONT.display, letterSpacing: '0.06em' }}>
            {progressText(drama)}
          </span>
        )}

        {drama.dateCompleted && (
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: 10.5, color: C.textDim, fontFamily: FONT.display, letterSpacing: '0.03em' }}>
            <CalendarIcon size={11} />{formatDate(drama.dateCompleted)}
          </span>
        )}

        {!canNavigate && (
          <span style={{ fontSize: 12, color: C.textDim, fontFamily: FONT.story, fontStyle: 'italic' }}>
            Edit only — no TMDB link
          </span>
        )}

        <div style={{ marginTop: 'auto', display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <StatusChip status={drama.status} small />
          {drama.pendingSync
            ? <PendingSyncMark compact />
            : <RelTime date={drama.createdAt} style={{ fontSize: 10.5, color: C.textDim, fontFamily: FONT.display, letterSpacing: '0.03em', whiteSpace: 'nowrap' }} />}
        </div>
      </div>
      </InfoLink>
      {drama.customTags?.length > 0 && (
        <span className="mid-ml-tags" style={{ ...themeVars(C), paddingLeft: 84, minWidth: 0 }}>
          <TagLine tags={drama.customTags} max={3} onTagClick={onTag} />
        </span>
      )}
      </div>

      <div style={{ alignSelf: 'flex-start', display: 'flex', flexDirection: 'column', gap: 4 }}>
        <EditButton drama={drama} onEdit={onEdit} size={44} />
        <QuickMenu entry={drama} disc={44} hit={44} solid />
      </div>
    </div>
  )
}

// ── Sort + country filter popup (glass sheet) ────────────────────────────────
const sheetLabel = {
  fontFamily: FONT.display, fontSize: 10, fontWeight: 700, letterSpacing: '0.24em',
  color: C.textDim, marginBottom: 10,
}

function FilterPopup({ chain, isDefault, onSort, onReset, selectedCountries, onToggleCountry, onClose }) {
  const headingId = useId()
  // Focus moves into the sheet on open and back to the opener on close;
  // Escape closes; the page behind doesn't scroll.
  const sheetRef  = useDialog(onClose)
  useEffect(() => {
    sheetRef.current?.querySelector('[aria-pressed="true"]')?.focus({ preventScroll: true })
  }, [sheetRef])

  return (
    <div
      onClick={e => e.target === e.currentTarget && onClose()}
      style={{
        position: 'fixed', inset: 0, zIndex: 9999,
        background: 'rgba(3,7,10,0.86)',
        display: 'flex', alignItems: 'flex-end', justifyContent: 'center',
      }}
    >
      <div
        ref={sheetRef} tabIndex={-1}
        role="dialog" aria-modal="true" aria-labelledby={headingId}
        style={{
          position: 'relative', boxSizing: 'border-box', outline: 'none',
          width: '100%', maxWidth: 480,
          background: `linear-gradient(180deg, ${C.surfaceHover}, ${C.surface} 45%)`,
          border: `1px solid ${C.borderGold}`, borderBottom: 'none',
          borderRadius: '20px 20px 0 0',
          padding: '18px 20px calc(96px + env(safe-area-inset-bottom, 0px))',
          boxShadow: `0 -24px 70px rgba(0,0,0,0.7), 0 0 50px ${C.gold}10`,
          maxHeight: '80vh', overflowY: 'auto',
          animation: 'mid-rise .35s cubic-bezier(.16,1,.3,1)',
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

        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, marginBottom: 10 }}>
          <div style={{ ...sheetLabel, marginBottom: 0 }}>SORT BY</div>
          {!isDefault && (
            <button
              type="button"
              onClick={onReset}
              style={{
                fontFamily: FONT.display, fontSize: 10.5, fontWeight: 600, letterSpacing: '0.16em',
                color: C.textMuted, background: 'transparent', border: '1px solid rgba(255,255,255,0.12)',
                borderRadius: 999, padding: '0 16px', minHeight: 44, cursor: 'pointer',
                WebkitTapHighlightColor: 'transparent', touchAction: 'manipulation',
              }}
            >RESET</button>
          )}
        </div>
        <p style={{ margin: '0 0 12px', fontFamily: FONT.story, fontStyle: 'italic', fontSize: 15, color: C.textMuted, lineHeight: 1.4 }}>
          {isDefault
            ? 'Tap one to sort by it, then another to sort within it (e.g. Country, then My Score).'
            : 'Tap another to add it as the next level; tap a numbered one to reverse it.'}
        </p>
        <div role="group" aria-label="Sort by" style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 22 }}>
          {SORT_OPTIONS.map(opt => {
            const level = chain.findIndex(s => s.key === opt.key)
            const active = level >= 0
            const dir = active ? chain[level].dir : null
            const multi = chain.length > 1
            return (
              <button
                key={opt.key}
                type="button"
                onClick={() => onSort(opt.key)}
                aria-pressed={active}
                aria-label={active
                  ? `${opt.label}, ${multi ? `level ${level + 1}, ` : ''}${dirLabel(opt.key, dir)}. Tap to reverse.`
                  : opt.label}
                style={{
                  fontFamily: FONT.display, fontSize: 11, fontWeight: 600, letterSpacing: '0.1em',
                  color: active ? C.bg : C.textMuted,
                  background: active ? C.primary : 'rgba(255,255,255,0.03)',
                  border: `1px solid ${active ? C.primary : 'rgba(255,255,255,0.1)'}`,
                  boxShadow: active ? `0 0 16px ${C.primary}44` : 'none',
                  borderRadius: 999, padding: '0 16px', minHeight: 44, cursor: 'pointer',
                  display: 'inline-flex', alignItems: 'center', gap: 7,
                  WebkitTapHighlightColor: 'transparent', touchAction: 'manipulation',
                }}
              >
                {active && multi && (
                  <span aria-hidden="true" style={{
                    display: 'inline-grid', placeItems: 'center', width: 18, height: 18, borderRadius: '50%',
                    fontSize: 10, fontWeight: 700, letterSpacing: 0, color: C.primary, background: C.bg,
                  }}>{level + 1}</span>
                )}
                {opt.label}
                {active && <ArrowIcon dir={dir} size={12} />}
              </button>
            )
          })}
        </div>

        <div style={sheetLabel}>COUNTRY</div>
        <div role="group" aria-label="Country" style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
          {COUNTRY_FILTERS.map(({ type, label }) => {
            const checked = selectedCountries.includes(type)
            const tc = TYPE_COLOR[type]
            return (
              <button
                key={type}
                type="button"
                onClick={() => onToggleCountry(type)}
                aria-pressed={checked}
                style={{
                  fontFamily: FONT.display, fontSize: 11, fontWeight: 600, letterSpacing: '0.1em',
                  color: checked ? tc : C.textDim,
                  background: checked ? `${tc}14` : 'rgba(255,255,255,0.03)',
                  border: `1px solid ${checked ? tc + '66' : 'rgba(255,255,255,0.1)'}`,
                  boxShadow: checked ? `0 0 14px ${tc}22` : 'none',
                  borderRadius: 999, padding: '0 16px', minHeight: 44, cursor: 'pointer',
                  display: 'inline-flex', alignItems: 'center', gap: 8,
                  WebkitTapHighlightColor: 'transparent', touchAction: 'manipulation',
                }}
              >
                <span aria-hidden="true" style={{
                  width: 16, height: 16, borderRadius: '50%', display: 'grid', placeItems: 'center',
                  border: `1px solid ${checked ? tc : C.textDim + '88'}`,
                  background: checked ? tc : 'transparent', color: C.bg,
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
// A filter with no match offers to clear it; an empty tab goes back to All;
// an empty list points to Browse.
function EmptyNotice({ status, searchQuery, countryFiltered, narrowed, total, onClearFilter, onShowAll, compact }) {
  const browse = { label: 'Browse dramas', to: '?page=Browse' }
  if (searchQuery || countryFiltered || narrowed) {
    return (
      <EmptyHint
        compact={compact}
        title="No titles match"
        text={searchQuery || countryFiltered ? emptyMessage(status, searchQuery, countryFiltered) : narrowed}
        action={{ label: 'Clear filter', onClick: onClearFilter }}
      />
    )
  }
  if (!total) {
    return (
      <EmptyHint
        compact={compact}
        title="Your list is empty"
        text="Browse trending dramas and add the ones that call to you."
        action={browse}
      />
    )
  }
  return (
    <EmptyHint
      compact={compact}
      title={EMPTY_TAB_TITLE[status] || 'Nothing here yet'}
      text={`Titles you mark “${status}” will gather here.`}
      action={{ label: 'Show all', onClick: onShowAll }}
      secondary={browse}
    />
  )
}

function EmptyState(props) {
  return (
    <tr>
      <td colSpan={TOTAL_COLUMNS}>
        <EmptyNotice {...props} />
      </td>
    </tr>
  )
}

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

  // Tab, title filter, sort and countries live in the URL (?status=&find=
  // &sort=&dir=&countries=) so Back restores them. Defaults are left out.
  const [searchParams, setSearchParams] = useSearchParams()
  const statusParam = searchParams.get('status')
  const activeTab   = STATUS_TABS.includes(statusParam) ? statusParam : 'All'
  const searchQuery = searchParams.get('find') || ''
  // Multi-level sort (?sort=country.asc,rating.desc), remembered per realm
  const sort = useSortChain('midgard', { validKeys: SORT_KEYS, defaultChain: DEFAULT_CHAIN, defaultDir })
  const { chain: sortChain, isDefault: sortIsDefault } = sort
  const countriesParam = searchParams.get('countries')
  const selectedCountries = useMemo(() => (
    countriesParam == null
      ? ALL_COUNTRY_TYPES
      : countriesParam.split(',').filter(t => ALL_COUNTRY_TYPES.includes(t))
  ), [countriesParam])

  // A tag clicked on a row (?tag=) and the active smart list (?sl=)
  const tagFilter = normaliseTag(searchParams.get('tag') || '')
  const slParam = searchParams.get('sl') || ''
  const { lists: smartLists, ready: smartReady } = useSmartLists('drama', myList.signedIn)
  const activeSmart = slParam ? smartLists.find(l => l.id === slParam) || null : null
  // While a smart list is showing, its rules decide and the tab reads as All
  const effectiveTab = activeSmart ? 'All' : activeTab

  const updateParams = useCallback((changes) => {
    setSearchParams(prev => {
      const next = new URLSearchParams(prev)
      for (const [k, v] of Object.entries(changes)) {
        if (v == null || v === '') next.delete(k)
        else next.set(k, v)
      }
      return next
    }, { replace: true })
  }, [setSearchParams])
  const setActiveTab = tab => updateParams({ status: tab === 'All' ? null : tab, sl: null })
  const setSearch    = q => updateParams({ find: q })
  const clearFilter  = () => updateParams({ find: null, countries: null, tag: null, sl: null })
  const setTagFilter = tag => updateParams({ tag: tag ? normaliseTag(tag) : null })
  const selectSmart  = useCallback(id => updateParams({ sl: id || null, status: null }), [updateParams])
  // A smart list that no longer exists (deleted elsewhere) drops out of the URL
  useEffect(() => {
    if (slParam && smartReady && !activeSmart) updateParams({ sl: null })
  }, [slParam, smartReady, activeSmart, updateParams])
  const filterBtnRef = useRef(null)
  const isCompact = useIsCompact()
  // Table (cards on phones) or cover grid, remembered on this device
  const [listView, setListView] = useListView()

  // The country filter can only be changed from the mobile Sort & Filter popup,
  // so only apply it while that control is available.
  const countryFiltered = isCompact && selectedCountries.length < ALL_COUNTRY_TYPES.length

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

  const counts = useMemo(() => {
    const map = { All: dramas.length }
    STATUS_TABS.slice(1).forEach(s => { map[s] = dramas.filter(d => d.status === s).length })
    return map
  }, [dramas])

  // A column already in the chain flips; a new one becomes the next level
  // (the first click replaces the default "newest added" order)
  const handleSort = sort.toggle

  const toggleCountry = (type) => {
    const next = selectedCountries.includes(type)
      ? selectedCountries.filter(t => t !== type)
      : [...selectedCountries, type]
    updateParams({ countries: next.length === ALL_COUNTRY_TYPES.length ? null : next.join(',') || 'none' })
  }

  // Closing the sheet hands focus back to the button that opened it
  const closeFilter = useCallback(() => {
    setFilterOpen(false)
    filterBtnRef.current?.focus()
  }, [])

  const filtered = useMemo(() => {
    let list = dramas

    if (activeSmart) {
      list = list.filter(d => matchesRules(d, activeSmart.rules))
    } else if (activeTab !== 'All') {
      list = list.filter(d => d.status === activeTab)
    }

    if (tagFilter) {
      list = list.filter(d => hasTag(d, tagFilter))
    }

    if (countryFiltered) {
      list = list.filter(d => selectedCountries.includes(d.type))
    }

    // Case-, accent- and punctuation-insensitive; original-language names
    // count too when the entry stores them
    if (searchQuery.trim()) {
      list = list.filter(d => entryMatches(d, searchQuery))
    }

    // Level by level; entries without a value go last at that level
    return [...list].sort(compareByChain(sortChain, sortValue, tieBreak))
  }, [dramas, activeTab, activeSmart, tagFilter, searchQuery, sortChain, selectedCountries, countryFiltered])

  // "Pick one for me" opens the app-wide picker, preset to dramas; offered
  // on All and Plan to Watch while something is planned
  const hasPlanned = useMemo(() => dramas.some(d => d.status === 'Plan to Watch'), [dramas])
  const listShown = !loading && !loadError
  const canPick = listShown && (effectiveTab === 'All' || effectiveTab === 'Plan to Watch') && hasPlanned
  const narrowed = tagFilter
    ? `Nothing tagged #${tagFilter}${activeSmart ? ` in “${activeSmart.name}”` : effectiveTab !== 'All' ? ` under “${effectiveTab}”` : ''}`
    : activeSmart ? `Nothing in “${activeSmart.name}” right now` : ''
  const emptyProps = {
    status: effectiveTab, searchQuery, countryFiltered, narrowed, total: dramas.length,
    onClearFilter: clearFilter, onShowAll: () => setActiveTab('All'),
  }

  // Gap check (sequels and earlier films not in the list, changed totals)
  const [gapsOpen, setGapsOpen] = useState(false)
  const gapsBtnRef = useRef(null)
  const closeGaps = useCallback(() => { setGapsOpen(false); gapsBtnRef.current?.focus() }, [])
  const runGaps = useCallback(opts => runDramaGaps(dramas, opts), [dramas])
  const { add: addToList, resolve: resolveEntry, upsert: upsertEntry } = myList
  const addGap = useCallback(node => addToList(node.item || { id: node.id, title: node.title }, node.kind, 'Plan to Watch'), [addToList])
  const fixTotal = useCallback(async (entry, total) => {
    const cur = resolveEntry(entry)
    // A finished title is finished at the new total too
    const current = cur.status === 'Completed' ? total : Math.min(Number(cur.episodes?.current) || 0, total)
    const episodes = { ...(cur.episodes || {}), total, current }
    const { data } = await axios.put(`${API}/${cur._id}`, { episodes })
    upsertEntry(data?._id ? data : { ...cur, episodes })
  }, [resolveEntry, upsertEntry])
  const gapNodeHref = useCallback(node => infoHref('drama', node.id, node.kind), [])
  const gapEntryHref = useCallback(e => entryHref('drama', e), [])

  // The mobile sheet button lights up when the view differs from the default
  const tuned = countryFiltered || !sortIsDefault
  const dateAddedLevel = sortChain.findIndex(s => s.key === 'createdAt')
  const dateAddedDir = dateAddedLevel >= 0 ? sortChain[dateAddedLevel].dir : null

  const tabs = STATUS_TABS.map(tab => (
    <StatusTab
      key={tab} label={tab}
      count={counts[tab] || 0}
      active={effectiveTab === tab}
      onClick={() => setActiveTab(tab)}
      isCompact={isCompact}
    />
  ))

  return (
    <div style={{ minWidth: 0 }}>
      <style>{`
        .mid-ml-search::placeholder { color: ${C.textDim}; font-style: italic; opacity: 1; }
        .mid-ml-search::-webkit-search-cancel-button { -webkit-appearance: none; display: none; }
        .mid-ml-tab { transition: transform .25s cubic-bezier(.16,1,.3,1); }
        .mid-ml-tab[aria-pressed="false"]:hover { transform: translateY(-2px); }
        .mid-ml-tab:active { transform: scale(.97); }
        .mid-ml-th:hover, .mid-ml-dateadded[aria-pressed="false"]:hover { color: ${C.text} !important; }
        .mid-ml-th-hint { opacity: .35; transition: opacity .2s; }
        .mid-ml-th:hover .mid-ml-th-hint, .mid-ml-th:focus-visible .mid-ml-th-hint { opacity: 1; }
        .mid-ml-row:hover td, .mid-ml-row:focus-visible td { background: rgba(21,35,46,0.55); }
        .mid-ml-row:hover .mid-ml-title, .mid-ml-row:focus-visible .mid-ml-title { color: ${C.text} !important; }
        .mid-ml-gem { opacity: .3; transition: opacity .25s; }
        .mid-ml-row:hover .mid-ml-gem, .mid-ml-row:focus-visible .mid-ml-gem { opacity: 1; }
        .mid-ml-thumb img { transition: transform .5s cubic-bezier(.16,1,.3,1); }
        .mid-ml-row-nav:hover .mid-ml-thumb img { transform: scale(1.08); }
        .mid-ml-row:has(.mid-ml-link:focus-visible) td { background: rgba(21,35,46,0.55); }
        .mid-ml-row:has(.mid-ml-link:focus-visible) .mid-ml-title { color: ${C.text} !important; }
        .mid-root .mid-ml-row:focus-visible { outline-offset: -2px; }
        .mid-ml-card { transition: transform .2s ease; }
        .mid-ml-card:has(.mid-ml-card-link:active) { transform: scale(.985); }
        .mid-ml-edit { transition: background .2s, border-color .2s; }
        .mid-ml-edit:hover { background: ${C.goldSoft} !important; border-color: ${C.gold} !important; }
        .mid-ml-spin { animation: mid-ml-turn 6s linear infinite; }
        .mid-ml-tool { transition: transform .2s ease, box-shadow .2s ease; }
        .mid-ml-tool:hover { transform: translateY(-1px); box-shadow: 0 0 16px rgba(238,199,114,0.18); }
        .mid-ml-tags .yf-tagline > button { cursor: pointer; border: none; font-family: inherit; }
        .mid-ml-tags .yf-tagline > button:focus-visible { outline: 2px solid ${C.gold}; outline-offset: 2px; }
        @media (max-width: 1023px) {
          .mid-ml-tags .yf-tagline { gap: 6px; }
          .mid-ml-tags .yf-tagline > button { min-height: 44px; padding: 0 12px; }
        }
        @keyframes mid-ml-turn { to { transform: rotate(360deg); } }
        @media (max-width: 1023px) {
          .mid-ml-chain .ysc-flip, .mid-ml-chain .ysc-x, .mid-ml-chain .ysc-reset { min-height: 44px; }
          .mid-ml-chain .ysc-x { width: 44px; }
        }
        @media (prefers-reduced-motion: reduce) {
          .mid-ml-tab, .mid-ml-card, .mid-ml-thumb img, .mid-ml-tool { transition: none; }
          .mid-ml-spin { animation: none; }
        }
      `}</style>

      {/* ── Controls ── */}
      {isCompact ? (
        <div className="mid-section" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div
            className="hide-scroll"
            role="group" aria-label="Filter by status"
            style={{ display: 'flex', gap: 6, overflowX: 'auto', padding: '4px 2px 6px', margin: '0 -2px' }}
          >
            {tabs}
          </div>

          <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
            <FilterField value={searchQuery} onChange={setSearch} isCompact />
            <button
              ref={filterBtnRef}
              type="button"
              onClick={() => setFilterOpen(true)}
              aria-label="Sort and filter"
              aria-haspopup="dialog"
              aria-expanded={filterOpen}
              style={{
                width: 46, height: 46, flexShrink: 0, borderRadius: '50%',
                display: 'grid', placeItems: 'center', padding: 0,
                background: tuned ? C.primarySoft : 'rgba(9,16,21,0.7)',
                border: `1px solid ${tuned ? C.primary + '77' : C.borderGold}`,
                color: tuned ? C.primary : C.gold,
                boxShadow: tuned ? `0 0 16px ${C.primary}33` : 'none',
                cursor: 'pointer',
                WebkitTapHighlightColor: 'transparent', touchAction: 'manipulation',
              }}
            ><SortIcon size={18} /></button>
          </div>
        </div>
      ) : (
        <div className="mid-section" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 14 }}>
          <div role="group" aria-label="Filter by status" style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            {tabs}
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
            {/* The table has no Date Added column, so its sort lives here */}
            <button
              type="button"
              className="mid-ml-dateadded"
              onClick={() => handleSort('createdAt')}
              aria-pressed={dateAddedLevel >= 0}
              aria-label={dateAddedLevel >= 0
                ? `Sorted by date added${sortChain.length > 1 ? ` (level ${dateAddedLevel + 1})` : ''}, ${dateAddedDir === 'asc' ? 'oldest' : 'newest'} first. Click to reverse.`
                : 'Sort by date added'}
              style={{
                display: 'inline-flex', alignItems: 'center', gap: 7, minHeight: 38, padding: '0 14px',
                borderRadius: 999, cursor: 'pointer', whiteSpace: 'nowrap',
                fontFamily: FONT.display, fontSize: 10.5, fontWeight: 600, letterSpacing: '0.16em', textTransform: 'uppercase',
                color: dateAddedLevel >= 0 ? C.gold : C.textMuted,
                background: dateAddedLevel >= 0 ? C.goldSoft : 'rgba(9,16,21,0.7)',
                border: `1px solid ${dateAddedLevel >= 0 ? C.gold + '77' : C.borderGold}`,
              }}
            >
              <CalendarIcon size={13} />
              Date added
              {dateAddedLevel >= 0 && sortChain.length > 1 && <LevelBadge n={dateAddedLevel + 1} />}
              {dateAddedLevel >= 0 && <ArrowIcon dir={dateAddedDir} size={12} />}
            </button>
            <FilterField value={searchQuery} onChange={setSearch} isCompact={false} />
          </div>
        </div>
      )}

      {/* Smart lists (saved filters), signed in only */}
      {myList.signedIn && listShown && (
        <div style={{ marginTop: isCompact ? 12 : 16, minWidth: 0 }}>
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
        </div>
      )}

      {/* Toolbar: Pick for me, Find gaps, the tag filter and the count */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap', padding: isCompact ? '14px 0 0' : '18px 0 0' }}>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', minWidth: 0 }}>
          {canPick && (
            <button
              type="button"
              className="mid-ml-tool"
              onClick={() => openPickForMe({ realm: 'drama' })}
              aria-haspopup="dialog"
              style={{ ...toolBtn, color: C.crystal, background: 'rgba(143,227,208,0.08)', border: `1px solid ${C.crystal}55` }}
            >
              <DiceIcon size={15} />
              Pick one for me
            </button>
          )}
          {listShown && dramas.length > 0 && (
            <button
              ref={gapsBtnRef}
              type="button"
              className="mid-ml-tool"
              onClick={() => setGapsOpen(true)}
              aria-haspopup="dialog"
              aria-expanded={gapsOpen}
              title="Sequels you haven’t added, films you skipped and episode counts that changed"
              style={{ ...toolBtn, color: C.gold, background: C.goldSoft, border: `1px solid ${C.gold}55` }}
            >
              <GapIcon size={15} />
              Find gaps
            </button>
          )}
          {tagFilter && (
            <button
              type="button"
              className="mid-ml-tool"
              onClick={() => setTagFilter(null)}
              aria-label={`Showing titles tagged ${tagFilter}. Clear the tag filter`}
              title="Clear the tag filter"
              style={{ ...toolBtn, textTransform: 'none', letterSpacing: '0.02em', fontFamily: 'inherit', fontSize: 13, fontWeight: 600, maxWidth: '100%', color: C.primary, background: C.primarySoft, border: `1px solid ${C.primary}66` }}
            >
              <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', minWidth: 0, maxWidth: isCompact ? 200 : 320 }}>#{tagFilter}</span>
              <CloseIcon size={13} />
            </button>
          )}
        </span>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 12, flexWrap: 'wrap', justifyContent: 'flex-end' }}>
          {!loading && !loadError && dramas.length > 0 && (
            <ListViewToggle view={listView} onChange={setListView} isCompact={isCompact} />
          )}
          {myList.offlineCopy && !loading && !loadError && (
            <span
              title="You’re seeing the copy kept on this device. Changes you make are saved here and sync when you’re back online."
              style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontFamily: FONT.story, fontStyle: 'italic', fontSize: 14, color: C.textMuted }}
            >
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke={C.silver} strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M7 18a4.5 4.5 0 0 1-.6-8.96A6 6 0 0 1 18 8.5a4 4 0 0 1 .5 7.97H7z" /><path d="M4 4l16 16" />
              </svg>
              Offline copy — changes will sync
            </span>
          )}
          <span aria-live="polite" style={{ fontSize: 12, color: C.textDim, fontFamily: FONT.display, letterSpacing: '0.16em', textTransform: 'uppercase' }}>
            {loading ? (
              'Counting…'
            ) : loadError ? null : (
              <><span style={{ color: C.gold, fontWeight: 700 }}>{filtered.length}</span> entr{filtered.length !== 1 ? 'ies' : 'y'}</>
            )}
          </span>
        </span>
      </div>
      <KnotRule color={C.gold} style={{ marginTop: 10 }} />

      {/* "Sorted by ① Country ↑ then ② My Score ↓" */}
      {!loading && !loadError && dramas.length > 0 && (
        <div className="mid-ml-chain" style={{ marginTop: isCompact ? 12 : 14 }}>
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
            hint={!isCompact}
          />
        </div>
      )}

      {/* List / Table */}
      {loading ? (
        <div role="status" style={{ padding: '64px 16px', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 14 }}>
          <span className="mid-ml-spin" style={{ display: 'inline-flex' }}>
            <SerpentEmblem size={38} color={C.gold} strokeWidth={1.1} style={{ opacity: 0.6 }} />
          </span>
          <span style={{ fontFamily: FONT.story, fontStyle: 'italic', fontSize: 19, color: C.textMuted }}>
            Loading the realm…
          </span>
        </div>
      ) : loadError ? (
        <div role="alert" style={{ padding: isCompact ? '48px 16px' : '64px 24px', textAlign: 'center', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 16 }}>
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
            <RewatchIcon size={14} />
            RETRY
          </button>
        </div>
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
        <div className="mid-section" style={{ ...glass, marginTop: 18 }}>
          <Filigree color={C.gold} size={12} opacity={0.45} />
          <div style={{ overflowX: 'auto', borderRadius: 16 }}>
            <table style={{ width: '100%', minWidth: 1020, borderCollapse: 'separate', borderSpacing: 0 }}>
              <thead>
                <tr>
                  {COLUMNS.map(col => (
                    <HeaderCell key={col.key} col={col} chain={sortChain} onSort={handleSort} />
                  ))}
                </tr>
              </thead>
              <tbody>
                {filtered.length === 0
                  ? <EmptyState {...emptyProps} />
                  : filtered.map((drama, i) => (
                      <DramaRow key={drama._id} drama={drama} index={i} onOpen={openInfo} onEdit={setEditing} onTag={setTagFilter} />
                    ))
                }
              </tbody>
            </table>
          </div>
        </div>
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
        />
      )}

      {gapsOpen && (
        <GapsDialog
          realm="drama"
          theme={C}
          entries={dramas}
          run={runGaps}
          nodeHref={gapNodeHref}
          entryHref={gapEntryHref}
          onAdd={addGap}
          onFixTotal={fixTotal}
          unit="episodes"
          plan="Plan to Watch"
          onClose={closeGaps}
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
