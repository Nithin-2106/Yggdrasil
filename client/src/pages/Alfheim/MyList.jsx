// client/src/pages/Alfheim/MyList.jsx
import { useState, useEffect, useMemo, useRef, useCallback, useId } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useIsCompact } from '../../hooks/useMediaQuery'
import { usePageTitle } from '../../hooks/usePageTitle'
import { C, FONT, FORMAT_COLOR, STATUS_COLOR } from './theme'
import { ElvenStar, Filigree, RuneStone, KnotRule } from './ornaments'
import { clickable } from './a11y'
import EntryModal from './EntryModal'
import { episodeProgress } from './entryShared'
import { useDialog } from './useDialog'
import { infoTo, linkReset } from './infoLink'
import { storedAnilistPosterProps, ratingColor, ratingLabel } from '../../utils/display'
import { useAnimeList, addEntry, updateEntry, liveEntry } from './listStore'
import QuickMenu from './QuickMenu'
import RelativeDate from './RelativeDate'
import { SyncMarker, OfflineNote } from './SyncMarker'
import { useSortChain, compareByChain } from '../../hooks/useSortChain'
import SortChainBar from '../../components/SortChainBar'
import { TagLine } from '../../components/Tags'
import { SmartListBar } from '../../components/SmartLists'
import GapsDialog from '../../components/GapsDialog'
import { themeVars, infoHref, entryHref } from '../../components/featureTheme'
import { hasTag, normaliseTag } from '../../utils/tags'
import { matchesRules, useSmartLists } from '../../utils/smartLists'
import { anilistPayload } from '../../utils/quickAdd'
import { openPickForMe } from '../../utils/globalUi'
import { ListViewSwitch, ListGrid } from './MyListGrid'

// List (table / cards) or cover grid, remembered on this device
const VIEW_KEY = 'ygg:alfheim:listView'
const readView = () => { try { return localStorage.getItem(VIEW_KEY) === 'grid' ? 'grid' : 'list' } catch { return 'list' } }

const FORMATS = ['Series', 'Movie', 'OVA', 'Special']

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

// Title, format and status read A→Z (status in tab order); everything else
// (dates, year, score, progress, rewatches) starts with the newest / highest
const defaultDir = key => (key === 'title' || key === 'format' || key === 'status' ? 'asc' : 'desc')

const SORT_OPTIONS = [
  { key: 'createdAt',     label: 'Date Added' },
  { key: 'title',         label: 'Title' },
  { key: 'status',        label: 'Status' },
  { key: 'format',        label: 'Format' },
  { key: 'year',          label: 'Year' },
  { key: 'rating',        label: 'My Score' },
  { key: 'progress',      label: 'Progress' },
  { key: 'dateCompleted', label: 'Date Completed' },
  { key: 'rewatchCount',  label: 'Rewatches' },
]
const SORT_LABELS = Object.fromEntries(SORT_OPTIONS.map(o => [o.key, o.label]))
const SORT_KEYS   = new Set(SORT_OPTIONS.map(o => o.key))
const DEFAULT_CHAIN = [{ key: 'createdAt', dir: 'desc' }]

// What each direction means, in words ("Title A → Z", "My Score high → low")
function dirLabel(key, dir) {
  const asc = dir === 'asc'
  switch (key) {
    case 'title':
    case 'format':        return asc ? 'A → Z' : 'Z → A'
    case 'status':        return asc ? 'Watching first' : 'Dropped first'
    case 'year':
    case 'createdAt':
    case 'dateCompleted': return asc ? 'oldest first' : 'newest first'
    default:              return asc ? 'low → high' : 'high → low'
  }
}

const timeOf = iso => {
  const t = iso ? new Date(iso).getTime() : NaN
  return Number.isNaN(t) ? null : t
}
// The value sorted on, or null when there is none (unrated, no date, never
// rewatched…): those always go last, whichever way the sort runs
function sortValue(a, key) {
  switch (key) {
    case 'title':         return (a.title || '').trim() || null
    case 'format':        return a.format || null
    case 'status': {
      const i = STATUS_TABS.indexOf(a.status)
      return i < 0 ? null : i
    }
    case 'year':          return Number(a.year) || null
    case 'rating':        return Number(a.rating) || null
    case 'rewatchCount':  return Number(a.rewatchCount) || null
    case 'progress': {
      const n = Number(a.episodes?.current)
      return Number.isFinite(n) ? n : null
    }
    case 'createdAt':
    case 'dateCompleted': return timeOf(a[key])
    default:              return null
  }
}
// Equal on every level: by title, then newest added, so the order never
// shuffles between renders
const titleCollator = new Intl.Collator(undefined, { sensitivity: 'base', numeric: true })
const tieBreak = (a, b) =>
  titleCollator.compare(a.title || '', b.title || '') || (timeOf(b.createdAt) || 0) - (timeOf(a.createdAt) || 0)

// The poster thumbnail now sits inside the Title cell.
const COLUMNS = [
  { key: 'index',         label: '#',         sortable: false, width: '56px',  align: 'center' },
  { key: 'title',         label: 'Title',     sortable: true,  width: 'auto',  align: 'left'   },
  { key: 'progress',      label: 'Progress',  sortable: true,  width: '118px', align: 'center' },
  { key: 'year',          label: 'Year',      sortable: true,  width: '84px',  align: 'center' },
  { key: 'dateCompleted', label: 'Completed', sortable: true,  width: '136px', align: 'left'   },
  { key: 'format',        label: 'Format',    sortable: true,  width: '108px', align: 'center' },
  { key: 'rewatchCount',  label: 'Rewatches', sortable: true,  width: '112px', align: 'center' },
  { key: 'rating',        label: 'My Score',  sortable: true,  width: '150px', align: 'center' },
  { key: 'edit',          label: 'Actions',   sortable: false, width: '112px', align: 'center' },
]

const TOTAL_COLUMNS = COLUMNS.length

// Title matching for the filter: case, accents and punctuation don't count
// ("pokemon" finds "Pokémon", "rezero" finds "Re:Zero"). Entries store a
// single `title`, so that is what is matched.
function foldTitle(str) {
  return (str || '')
    .normalize('NFKD').replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()
}

const shimmerBg = {
  background: `linear-gradient(110deg, ${C.surface} 30%, ${C.surfaceHover} 50%, ${C.surface} 70%)`,
  backgroundSize: '200% 100%', animation: 'shimmer 1.6s infinite',
}

function formatDate(iso) {
  if (!iso) return '—'
  return new Date(iso).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'UTC' })
}

// The app-wide rating scale (utils/display)
const scoreColor = r => ratingColor(r) || C.textDim

const glass = {
  position: 'relative', borderRadius: 16,
  background: 'linear-gradient(180deg, rgba(21,32,57,0.72), rgba(14,21,38,0.6))',
  border: '1px solid rgba(255,255,255,0.07)',
  boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.05), 0 18px 50px rgba(0,0,0,0.35)',
}

const placeholder = (size = 18) => (
  <div style={{
    width: '100%', height: '100%', display: 'grid', placeItems: 'center',
    background: `radial-gradient(circle at 50% 40%, ${C.surfaceHover}, ${C.bg})`,
  }}>
    <ElvenStar size={size} color={C.textDim} strokeWidth={1.2} />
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

function DiceIcon({ size = 14 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" {...svgBase} strokeWidth="1.7" style={{ flexShrink: 0 }}>
      <rect x="4" y="4" width="16" height="16" rx="3.5" />
      <circle cx="9" cy="9" r="1.1" fill="currentColor" stroke="none" />
      <circle cx="15" cy="15" r="1.1" fill="currentColor" stroke="none" />
      <circle cx="15" cy="9" r="1.1" fill="currentColor" stroke="none" />
      <circle cx="9" cy="15" r="1.1" fill="currentColor" stroke="none" />
    </svg>
  )
}

// A chain with a missing link: the gap check
function GapIcon({ size = 14 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" {...svgBase} strokeWidth="1.8" style={{ flexShrink: 0 }}>
      <path d="M9.5 14.5l-2 2a3.5 3.5 0 0 1-5-5l3-3a3.5 3.5 0 0 1 5 0" />
      <path d="M14.5 9.5l2-2a3.5 3.5 0 0 1 5 5l-3 3a3.5 3.5 0 0 1-5 0" />
      <path d="M12 3v2M12 19v2" />
    </svg>
  )
}

// Toolbar pill (Pick for me, Find gaps)
const toolPill = (color, soft, border, isCompact) => ({
  display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 8,
  fontFamily: FONT.display, fontSize: 10.5, fontWeight: 700, letterSpacing: '0.16em', textTransform: 'uppercase',
  borderRadius: 999, padding: '0 14px', minHeight: isCompact ? 44 : 36, cursor: 'pointer', whiteSpace: 'nowrap',
  boxSizing: 'border-box', color, background: soft, border: `1px solid ${border}`,
  WebkitTapHighlightColor: 'transparent', touchAction: 'manipulation',
})

function PencilIcon({ size = 16 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" {...svgBase} strokeWidth="1.8">
      <path d="M4 20h4L19 9l-4-4L4 16v4z" /><path d="M13.5 6.5l4 4" />
    </svg>
  )
}

// Opens the edit modal. Clicks and keys stop here so the row/card behind it
// (which opens the Info page) doesn't also fire.
function EditButton({ title, onEdit, size = 36, iconSize = 15 }) {
  return (
    <button
      type="button"
      className="alf-ml-edit"
      aria-label={`Edit ${title}`}
      title="Edit entry"
      onClick={(e) => { e.stopPropagation(); onEdit() }}
      onKeyDown={(e) => e.stopPropagation()}
      style={{
        width: size, height: size, flexShrink: 0, borderRadius: '50%', padding: 0,
        display: 'grid', placeItems: 'center',
        background: 'rgba(10,17,32,0.7)', border: `1px solid ${C.borderGold}`,
        color: C.gold, cursor: 'pointer',
        WebkitTapHighlightColor: 'transparent', touchAction: 'manipulation',
      }}
    >
      <PencilIcon size={iconSize} />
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

function FormatBadge({ format }) {
  if (!format) return <span style={{ color: C.textDim, fontFamily: FONT.display }}>—</span>
  const fc = FORMAT_COLOR[format] || C.primary
  return (
    <span style={{
      display: 'inline-block', fontSize: 10, fontWeight: 600, letterSpacing: '0.14em', color: fc,
      padding: '4px 11px', borderRadius: 999, border: `1px solid ${fc}55`, background: `${fc}12`,
      fontFamily: FONT.display, whiteSpace: 'nowrap',
    }}>{format}</span>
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

// Rewatches only show once there are any; 0 reads as a dash
function WatchCountDisplay({ count }) {
  const n = count || 0
  if (!n) return <span style={{ color: C.textDim, fontSize: 14, fontFamily: FONT.display }}>—</span>
  return (
    <span aria-label={`Rewatched ${n} time${n === 1 ? '' : 's'}`} style={{
      display: 'inline-flex', alignItems: 'center', gap: 6,
      fontFamily: FONT.display, fontSize: 14, fontWeight: 700, color: C.primary,
    }}>
      <span style={{ opacity: 0.75, display: 'inline-flex' }}><RewatchIcon size={13} /></span>
      {n}
    </span>
  )
}

// Episodes watched: "12 / 25", "12 / ?" when the total is unknown, else "—"
function progressText(episodes) {
  const ep = episodeProgress(episodes)
  if (!ep) return null
  return { text: `${ep.current} / ${ep.total ?? '?'}`, pct: ep.pct }
}

function ProgressBar({ pct, width = '100%' }) {
  return (
    <span aria-hidden="true" style={{ display: 'block', height: 3, width, background: 'rgba(255,255,255,0.08)', borderRadius: 3, overflow: 'hidden' }}>
      <span style={{ display: 'block', height: '100%', width: `${pct}%`, background: `linear-gradient(90deg, ${C.aurora}, ${C.primary})` }} />
    </span>
  )
}

function ProgressCell({ episodes }) {
  const p = progressText(episodes)
  if (!p) return <span style={{ color: C.textDim, fontSize: 14, fontFamily: FONT.display }}>—</span>
  return (
    <div style={{ display: 'inline-flex', flexDirection: 'column', alignItems: 'center', gap: 6, minWidth: 64 }}>
      <span style={{ fontFamily: FONT.display, fontSize: 14, fontWeight: 700, color: C.text, whiteSpace: 'nowrap' }}>{p.text}</span>
      {p.pct != null && <ProgressBar pct={p.pct} width={64} />}
    </div>
  )
}

// Small numbered gem: which sort level a column is (1 = sorted first)
function LevelBadge({ n, inverted = false }) {
  return (
    <span aria-hidden="true" style={{
      display: 'inline-grid', placeItems: 'center', width: 16, height: 16, borderRadius: '50%',
      fontFamily: FONT.display, fontSize: 9.5, fontWeight: 700, letterSpacing: 0, lineHeight: 1,
      color: inverted ? C.primary : C.bg, background: inverted ? C.bg : C.gold,
    }}>{n}</span>
  )
}

// ── Table header cell ─────────────────────────────────────────────────────────
function HeaderCell({ col, chain, onSort }) {
  const level    = col.sortable ? chain.findIndex(s => s.key === col.key) : -1
  const isActive = level >= 0
  const sortDir  = isActive ? chain[level].dir : null
  // aria-sort belongs on the primary sort column only
  const ariaSort = col.sortable ? (level === 0 ? (sortDir === 'asc' ? 'ascending' : 'descending') : 'none') : undefined
  const showLevel = isActive && chain.length > 1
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
          className="alf-ml-th"
          onClick={() => onSort(col.key)}
          aria-label={isActive
            ? `${col.label}: ${showLevel ? `sort level ${level + 1}, ` : ''}${dirLabel(col.key, sortDir)}. Activate to reverse.`
            : `Sort by ${col.label}${chain.length === 1 && chain[0].key === DEFAULT_CHAIN[0].key && chain[0].dir === DEFAULT_CHAIN[0].dir ? '' : ', added as the next level'}`}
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
          <span className={isActive ? undefined : 'alf-ml-th-hint'} style={{ display: 'inline-flex', alignItems: 'center', gap: 3, color: isActive ? C.gold : C.textDim }}>
            {isActive ? <ArrowIcon dir={sortDir} size={12} /> : <SortBothIcon size={12} />}
            {showLevel && <LevelBadge n={level + 1} />}
          </span>
        </button>
      ) : (
        <span style={{ ...labelStyle, display: 'block', padding: '0 16px', lineHeight: '50px', color: C.textDim }}>{col.label}</span>
      )}
    </th>
  )
}

// ── Anime row (desktop table) ───────────────────────────────────────────────
function AnimeRow({ anime, index, onNavigate, onEdit, onTag }) {
  const sc = STATUS_COLOR[anime.status] || C.textMuted
  const canNavigate = !!anime.anilistId

  const td = { padding: '12px 16px', borderBottom: '1px solid rgba(255,255,255,0.05)', verticalAlign: 'middle' }

  // With an AniList link, the poster + title is a real link (new tab,
  // middle-click) and a click anywhere else on the row opens the title too.
  // Without one, the row opens the editor instead of being dead.
  const rowProps = canNavigate
    ? { onClick: e => { if (!e.target.closest('a, button')) onNavigate('Info', anime.anilistId) } }
    : { ...clickable(onEdit), role: 'button', 'aria-label': `Edit ${anime.title}` }
  const TitleWrap = canNavigate ? Link : 'div'

  return (
    <tr
      className="alf-ml-row"
      {...rowProps}
      style={{ '--sc': sc, cursor: 'pointer' }}
    >
      {/* # with the status gem on the left edge */}
      <td style={{ ...td, textAlign: 'center', position: 'relative' }}>
        <span aria-hidden="true" className="alf-ml-gem" style={{ position: 'absolute', left: 0, top: '22%', bottom: '22%', width: 2, borderRadius: 2, background: sc, boxShadow: `0 0 10px ${sc}` }} />
        <span style={{ fontFamily: FONT.display, fontSize: 13, color: C.textDim }}>{index + 1}</span>
      </td>

      {/* Poster + title + status */}
      <td style={td}>
        <TitleWrap
          {...(canNavigate ? { to: infoTo(anime.anilistId), className: 'alf-ml-link', 'aria-label': anime.title } : {})}
          style={{ ...linkReset, display: 'flex', alignItems: 'center', gap: 16, minWidth: 0 }}
        >
          <div className="alf-ml-thumb" style={{
            width: 46, height: 66, flexShrink: 0, borderRadius: 8, overflow: 'hidden',
            background: C.surface, border: '1px solid rgba(255,255,255,0.08)',
            boxShadow: '0 6px 16px rgba(0,0,0,0.45)',
          }}>
            {anime.coverImage
              ? <img {...storedAnilistPosterProps(anime.coverImage, '46px')} alt="" loading="lazy" style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
              : placeholder(16)
            }
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 7, minWidth: 0 }}>
            <span className="alf-ml-title" style={{
              fontSize: 15, fontWeight: 600, lineHeight: 1.3, color: C.textMuted,
              overflow: 'hidden', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical',
            }}>
              {anime.title}
            </span>
            {!canNavigate && (
              <span style={{ fontSize: 13, color: C.textDim, fontFamily: FONT.story, fontStyle: 'italic' }}>
                Edit only — no AniList link
              </span>
            )}
            <span style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
              <StatusChip status={anime.status} />
              {anime.pendingSync
                ? <SyncMarker entry={anime} />
                : <RelativeDate at={anime.createdAt} style={{ fontSize: 11, color: C.textDim, fontFamily: FONT.display, letterSpacing: '0.04em' }} />}
            </span>
          </div>
        </TitleWrap>
        {anime.customTags?.length > 0 && (
          <div className="yf" style={{ ...themeVars(C), paddingLeft: 62, marginTop: 8 }}>
            <TagLine tags={anime.customTags} max={4} onTagClick={onTag} />
          </div>
        )}
      </td>

      <td style={{ ...td, textAlign: 'center' }}>
        <ProgressCell episodes={anime.episodes} />
      </td>

      <td style={{ ...td, textAlign: 'center' }}>
        <span style={{ fontFamily: FONT.display, fontSize: 14, color: anime.year ? C.textMuted : C.textDim }}>{anime.year || '—'}</span>
      </td>

      <td style={td}>
        <span style={{ fontSize: 13, color: anime.dateCompleted ? C.textMuted : C.textDim, fontFamily: FONT.display, letterSpacing: '0.03em', whiteSpace: 'nowrap' }}>
          {formatDate(anime.dateCompleted)}
        </span>
      </td>

      <td style={{ ...td, textAlign: 'center' }}>
        <FormatBadge format={anime.format} />
      </td>

      <td style={{ ...td, textAlign: 'center' }}>
        <WatchCountDisplay count={anime.rewatchCount} />
      </td>

      <td style={{ ...td, textAlign: 'center' }}>
        <ScoreDisplay rating={anime.rating} />
      </td>

      <td style={{ ...td, textAlign: 'center' }}>
        <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 2 }}>
          <EditButton title={anime.title} onEdit={onEdit} />
          {/* Quick status change, without opening the form */}
          <QuickMenu entry={anime} visual={36} tone="plain" />
        </div>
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
      className="alf-ml-tab"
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
        className="alf-ml-search"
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
          background: focused ? 'rgba(14,21,38,0.95)' : 'rgba(10,17,32,0.7)',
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
function MobileAnimeCard({ anime, onEdit, onTag }) {
  const sc = STATUS_COLOR[anime.status] || C.textMuted
  const fc = FORMAT_COLOR[anime.format] || C.primary
  const canNavigate = !!anime.anilistId
  const rewatches = anime.rewatchCount || 0
  const rc = anime.rating ? scoreColor(anime.rating) : C.textDim
  const progress = progressText(anime.episodes)

  // With an AniList link, a real link covers the card and the Edit button
  // sits above it (a sibling, never inside the link). Without one, the card
  // opens the editor instead of being dead.
  return (
    <div
      className="alf-ml-card"
      {...(canNavigate ? {} : { ...clickable(onEdit), role: 'button', 'aria-label': `Edit ${anime.title}` })}
      style={{
        position: 'relative', overflow: 'hidden',
        display: 'flex', gap: 12, padding: '10px 12px 10px 10px',
        borderRadius: 14,
        background: `linear-gradient(90deg, ${sc}10, rgba(21,32,57,0.62) 38%, rgba(14,21,38,0.5))`,
        border: '1px solid rgba(255,255,255,0.06)',
        boxShadow: '0 8px 22px rgba(0,0,0,0.35)',
        cursor: 'pointer',
        WebkitTapHighlightColor: 'transparent', touchAction: 'manipulation',
      }}
    >
      <span aria-hidden="true" style={{ position: 'absolute', left: 0, top: '18%', bottom: '18%', width: 2, borderRadius: 2, background: sc, boxShadow: `0 0 10px ${sc}` }} />

      {canNavigate && (
        <Link
          to={infoTo(anime.anilistId)}
          className="alf-ml-cardlink"
          aria-label={anime.title}
          style={{ ...linkReset, position: 'absolute', inset: 0, zIndex: 1, borderRadius: 14 }}
        />
      )}

      <div style={{
        width: 72, height: 104, flexShrink: 0, position: 'relative',
        borderRadius: 10, overflow: 'hidden', background: C.surface,
        border: '1px solid rgba(255,255,255,0.08)',
      }}>
        {anime.coverImage
          ? <img {...storedAnilistPosterProps(anime.coverImage, '72px')} alt="" loading="lazy" style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
          : placeholder(22)
        }
        {anime.format && (
          <>
            <div aria-hidden="true" style={{ position: 'absolute', inset: 0, background: 'linear-gradient(180deg, rgba(7,11,22,0.5), transparent 35%)' }} />
            <PosterBadge color={fc} style={{ top: 5, left: 5 }}>{anime.format}</PosterBadge>
          </>
        )}
      </div>

      <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 6 }}>
        <span style={{
          fontSize: 14, fontWeight: 600, color: C.text, lineHeight: 1.3,
          display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden',
          overflowWrap: 'anywhere',
        }}>{anime.title}</span>

        <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap', fontFamily: FONT.display }}>
          {anime.rating ? (
            <span title={ratingLabel(anime.rating)} style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: 13, fontWeight: 700, color: rc }}>
              <StarIcon size={12} color={rc} />{anime.rating}
              <span style={{ position: 'absolute', width: 1, height: 1, overflow: 'hidden', clip: 'rect(0 0 0 0)' }}> out of 10, {ratingLabel(anime.rating)}</span>
            </span>
          ) : (
            <span style={{ fontSize: 12, color: C.textDim }}>—</span>
          )}
          {anime.year && <span style={{ fontSize: 11, color: C.textDim }}>{anime.year}</span>}
          {rewatches > 0 && (
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: 11, fontWeight: 700, color: C.primary }}>
              <RewatchIcon size={12} />{rewatches}
            </span>
          )}
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0, fontFamily: FONT.display }}>
          <span style={{ fontSize: 9.5, letterSpacing: '0.18em', color: C.primary, flexShrink: 0 }}>EP</span>
          <span style={{ fontSize: 12, fontWeight: 700, color: progress ? C.text : C.textDim, whiteSpace: 'nowrap' }}>{progress ? progress.text : '—'}</span>
          {progress?.pct != null && <span style={{ flex: 1, minWidth: 0, maxWidth: 110 }}><ProgressBar pct={progress.pct} /></span>}
        </div>

        {anime.dateCompleted && (
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: 10.5, color: C.textDim, fontFamily: FONT.display, letterSpacing: '0.03em' }}>
            <CalendarIcon size={11} />{formatDate(anime.dateCompleted)}
          </span>
        )}

        {!canNavigate && (
          <span style={{ fontSize: 13, color: C.textDim, fontFamily: FONT.story, fontStyle: 'italic', lineHeight: 1.2 }}>
            Edit only — no AniList link
          </span>
        )}

        <div style={{ marginTop: 'auto', display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <StatusChip status={anime.status} small />
          {anime.pendingSync
            ? <SyncMarker entry={anime} compact />
            : <RelativeDate at={anime.createdAt} style={{ fontSize: 10.5, color: C.textDim, fontFamily: FONT.display, letterSpacing: '0.03em' }} />}
        </div>

        {/* Above the card's link, so a tag filters instead of opening the title */}
        {anime.customTags?.length > 0 && (
          <div className="yf" style={{ ...themeVars(C), position: 'relative', zIndex: 2, minWidth: 0 }}>
            <TagLine tags={anime.customTags} max={3} onTagClick={onTag} />
          </div>
        )}
      </div>

      <div style={{ alignSelf: 'center', marginRight: -4, position: 'relative', zIndex: 2, display: 'flex', flexDirection: 'column', gap: 4 }}>
        <EditButton title={anime.title} onEdit={onEdit} size={44} iconSize={17} />
        <QuickMenu entry={anime} visual={40} tone="plain" />
      </div>
    </div>
  )
}

// ── Sort popup (glass sheet) ─────────────────────────────────────────────────
// Builds the same chain as the table headers: each option tapped becomes
// the next level (the first replaces the default order), tapping one that's
// already in the chain reverses it.
function SortPopup({ chain, isDefault, onSort, onReset, onClose }) {
  const headingId = useId()
  const hintId    = useId()
  const sheetRef  = useRef(null)

  // Focus moves to the first sort level on open and back to the Sort button
  // on close; Escape closes
  useDialog(sheetRef, onClose, '[aria-pressed="true"]')
  const multi = chain.length > 1

  return (
    <div
      onClick={e => e.target === e.currentTarget && onClose()}
      style={{
        position: 'fixed', inset: 0, zIndex: 9999,
        background: 'rgba(4,6,14,0.86)',
        display: 'flex', alignItems: 'flex-end', justifyContent: 'center',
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
          border: `1px solid ${C.borderGold}`, borderBottom: 'none',
          borderRadius: '20px 20px 0 0',
          padding: '18px 20px calc(96px + env(safe-area-inset-bottom, 0px))',
          boxShadow: `0 -24px 70px rgba(0,0,0,0.7), 0 0 50px ${C.gold}10`,
          maxHeight: '80vh', overflowY: 'auto',
          animation: 'alf-rise .35s cubic-bezier(.16,1,.3,1)',
        }}
      >
        <Filigree color={C.gold} size={13} opacity={0.55} inset={8} />

        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
          <span style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <RuneStone rune="ᚱ" color={C.gold} size={26} />
            <span id={headingId} style={{ fontFamily: FONT.display, fontSize: 12, fontWeight: 700, letterSpacing: '0.26em', color: C.gold }}>
              SORT BY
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

        <KnotRule color={C.gold} style={{ marginBottom: 12 }} />

        <p id={hintId} style={{ margin: '0 0 14px', fontFamily: FONT.story, fontStyle: 'italic', fontSize: 15, color: C.textMuted, lineHeight: 1.35 }}>
          {isDefault
            ? 'Tap one to sort by it, then another to sort within it.'
            : 'Tap another to sort within these; tap a chosen one to reverse it.'}
        </p>

        <div role="group" aria-describedby={hintId} style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
          {SORT_OPTIONS.map(opt => {
            const level  = chain.findIndex(c => c.key === opt.key)
            const active = level >= 0
            const dir    = active ? chain[level].dir : null
            return (
              <button
                key={opt.key}
                type="button"
                onClick={() => onSort(opt.key)}
                aria-pressed={active}
                aria-label={active
                  ? `${opt.label}${multi ? `, level ${level + 1}` : ''}, ${dirLabel(opt.key, dir)}. Tap to reverse.`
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
                {active && multi && <LevelBadge n={level + 1} inverted />}
                {opt.label}
                {active && <ArrowIcon dir={dir} size={12} />}
              </button>
            )
          })}
        </div>

        {!isDefault && (
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap', marginTop: 16 }}>
            <span style={{ fontFamily: FONT.story, fontStyle: 'italic', fontSize: 14, color: C.textDim, minWidth: 0, overflowWrap: 'anywhere' }}>
              {chain.map((c, i) => `${i ? 'then ' : ''}${SORT_LABELS[c.key]} (${dirLabel(c.key, c.dir)})`).join(', ')}
            </span>
            <button
              type="button"
              onClick={onReset}
              style={{
                fontFamily: FONT.display, fontSize: 11, fontWeight: 600, letterSpacing: '0.16em', textTransform: 'uppercase',
                color: C.textMuted, background: 'transparent',
                border: '1px solid rgba(255,255,255,0.14)', borderRadius: 999,
                padding: '0 18px', minHeight: 44, cursor: 'pointer', flexShrink: 0,
                WebkitTapHighlightColor: 'transparent', touchAction: 'manipulation',
              }}
            >Reset</button>
          </div>
        )}
      </div>
    </div>
  )
}

// ── Empty / error states ─────────────────────────────────────────────────────
const EMPTY_TAB = {
  'Watching':      'Nothing being watched right now',
  'Completed':     'Nothing completed yet',
  'Plan to Watch': 'Nothing planned yet',
  'On Hold':       'Nothing On Hold',
  'Dropped':       'Nothing dropped',
}

// What to say, and the one thing to do about it:
// an empty list → Browse; a filter with no match → clear it;
// an empty status tab → back to All
function emptyHint({ total, status, searchQuery, tag, smartList, onBrowse, onClearFilter, onShowAll, onClearTag, onClearSmart }) {
  if (!total) return { rune: 'ᚨ', text: 'Your list is empty — browse trending anime to begin your chronicle', action: 'Browse anime', onAction: onBrowse }
  if (searchQuery.trim() && (tag || smartList)) return { rune: 'ᚲ', text: <>No titles match <span style={{ color: C.primary }}>“{searchQuery.trim()}”</span> here</>, action: 'Clear filter', onAction: onClearFilter }
  if (tag) return { rune: 'ᛏ', color: C.primary, text: <>Nothing tagged <span style={{ color: C.primary }}>#{tag}</span>{smartList ? ` in ${smartList.name}` : status !== 'All' ? ` in ${status}` : ''}</>, action: 'Clear tag', onAction: onClearTag }
  if (smartList) return { rune: 'ᛊ', text: <>Nothing in <span style={{ color: C.gold }}>{smartList.name}</span> yet</>, action: 'Clear smart list', onAction: onClearSmart }
  if (searchQuery.trim()) return { rune: 'ᚲ', text: <>No titles match <span style={{ color: C.primary }}>“{searchQuery.trim()}”</span>{status !== 'All' ? ` in ${status}` : ''}</>, action: 'Clear filter', onAction: onClearFilter }
  return { rune: STATUS_CONFIG[status]?.rune || 'ᚨ', color: STATUS_CONFIG[status]?.color, text: EMPTY_TAB[status] || 'Nothing here yet', action: 'Show all', onAction: onShowAll }
}

function EmptyNotice({ hint, compact }) {
  const color = hint.color || C.gold
  return (
    <div style={{ padding: compact ? '44px 16px' : '60px 24px', textAlign: 'center', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 14 }}>
      <RuneStone rune={hint.rune} color={color} size={compact ? 38 : 44} />
      <div style={{ fontFamily: FONT.story, fontStyle: 'italic', fontSize: compact ? 18 : 20, color: C.textMuted, maxWidth: 420, overflowWrap: 'anywhere', lineHeight: 1.4 }}>
        {hint.text}
      </div>
      <button
        type="button"
        onClick={hint.onAction}
        style={{
          display: 'inline-flex', alignItems: 'center', gap: 8, marginTop: 2,
          fontFamily: FONT.display, fontSize: 11, fontWeight: 600, letterSpacing: '0.2em', textTransform: 'uppercase',
          color: C.gold, background: 'rgba(242,207,126,0.06)',
          border: `1px solid ${C.borderGold}`, borderRadius: 999,
          padding: '0 22px', minHeight: 44, cursor: 'pointer',
          WebkitTapHighlightColor: 'transparent', touchAction: 'manipulation',
        }}
      >
        <ElvenStar size={13} color={C.gold} strokeWidth={1.8} />
        {hint.action}
      </button>
    </div>
  )
}

function EmptyState({ hint }) {
  return (
    <tr>
      <td colSpan={TOTAL_COLUMNS}>
        <EmptyNotice hint={hint} />
      </td>
    </tr>
  )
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
  // Tab, sort chain and title filter live in the URL
  // (?status=…&sort=title.asc,rating.desc&filter=…) so Back from a title
  // returns to the same view
  const [searchParams, setSearchParams] = useSearchParams()
  const statusParam = searchParams.get('status')
  // A tag (?tag=cosy) and a smart list (?sl=<id>) filter too; while a smart
  // list is showing, its own rules decide the statuses (the tab reads All)
  const activeTag   = normaliseTag(searchParams.get('tag')) || null
  const slParam     = searchParams.get('sl') || null
  const smart       = useSmartLists('anime', list.signedIn)
  const activeSmart = list.signedIn && slParam ? smart.lists.find(l => l.id === slParam) || null : null
  const activeTab   = slParam ? 'All' : STATUS_TABS.includes(statusParam) ? statusParam : 'All'
  const { chain, isDefault, toggle, setChain, remove: removeSort, reset: resetSort } = useSortChain('alfheim', {
    validKeys: SORT_KEYS, defaultChain: DEFAULT_CHAIN, defaultDir,
  })
  const [searchQuery, setSearch]      = useState(() => searchParams.get('filter') || '')
  const [sortOpen,    setSortOpen]    = useState(false)
  const [view, setViewState] = useState(readView)
  const setView = v => { setViewState(v); try { localStorage.setItem(VIEW_KEY, v) } catch { /* private mode */ } }

  // Replaces the history entry, and skips no-op writes (a fresh entry would
  // cut short the scroll restore that runs while the list loads)
  const setParams = useCallback((patch) => {
    const next = new URLSearchParams(searchParams)
    for (const [k, v] of Object.entries(patch)) {
      if (v == null || v === '') next.delete(k)
      else next.set(k, v)
    }
    if (next.toString() !== searchParams.toString()) setSearchParams(next, { replace: true })
  }, [searchParams, setSearchParams])
  const setActiveTab = tab => setParams({ status: tab === 'All' ? null : tab, sl: null })
  const selectSmart  = id => setParams({ sl: id || null, status: null })
  const setTag       = tag => setParams({ tag: tag ? normaliseTag(tag) : null })

  // A smart list that no longer exists (deleted elsewhere) drops out of the URL
  useEffect(() => {
    if (slParam && smart.ready && list.signedIn && !smart.lists.some(l => l.id === slParam)) setParams({ sl: null })
  }, [slParam, smart.ready, smart.lists, list.signedIn, setParams])

  // ── Gap check ──
  const [gapsOpen, setGapsOpen] = useState(false)
  const closeGaps = useCallback(() => setGapsOpen(false), [])
  const addGap = useCallback(async node => {
    await addEntry(anilistPayload('anime', node), 'Plan to Watch')
  }, [])
  const fixGapTotal = useCallback(async (entry, total) => {
    // The gap result may be older than your latest progress: use the live copy.
    const live = liveEntry(entry)
    const current = live.status === 'Completed' ? total : Math.min(live.episodes?.current ?? 0, total)
    await updateEntry(live, { episodes: { ...(live.episodes || {}), current, total } })
  }, [])

  // The typed filter reaches the URL after a short pause, not every keystroke
  useEffect(() => {
    const t = setTimeout(() => setParams({ filter: searchQuery.trim() ? searchQuery : null }), 300)
    return () => clearTimeout(t)
  }, [searchQuery, setParams])
  const sortBtnRef = useRef(null)
  const isCompact = useIsCompact()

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

  const counts = useMemo(() => {
    const map = { All: anime.length }
    STATUS_TABS.slice(1).forEach((s) => { map[s] = anime.filter((a) => a.status === s).length })
    return map
  }, [anime])

  // A column/option: the first replaces the default order, each further one
  // sorts within the ones before it, one already chosen reverses
  const handleSort = toggle
  // "Date added" on its own: reverse it if that's the order, else go back to it
  const byDateAdded = chain.length === 1 && chain[0].key === 'createdAt'
  const sortByDateAdded = () => {
    if (byDateAdded) toggle('createdAt')
    else setChain([{ key: 'createdAt', dir: 'desc' }])
  }

  // Closing the sort sheet hands focus back to the button that opened it
  // (useDialog in the sheet does that)
  const closeSort = useCallback(() => setSortOpen(false), [])

  // Titles folded once per list load, not on every keystroke
  const foldedTitles = useMemo(() => new Map(anime.map((a) => [a._id, foldTitle(a.title)])), [anime])

  const filtered = useMemo(() => {
    let list = anime

    if (activeSmart) list = list.filter((a) => matchesRules(a, activeSmart.rules))
    else if (activeTab !== 'All') list = list.filter((a) => a.status === activeTab)

    if (activeTag) list = list.filter((a) => hasTag(a, activeTag))

    const q = foldTitle(searchQuery)
    if (q) {
      const qCompact = q.replace(/ /g, '')
      list = list.filter((a) => {
        const t = foldedTitles.get(a._id) ?? foldTitle(a.title)
        return t.includes(q) || t.replace(/ /g, '').includes(qCompact)
      })
    }

    return [...list].sort(compareByChain(chain, sortValue, tieBreak))
  }, [anime, foldedTitles, activeTab, activeSmart, activeTag, searchQuery, chain])

  const sorted = !isDefault

  const emptyHintNow = filtered.length === 0
    ? emptyHint({
        total: anime.length, status: activeTab, searchQuery, tag: activeTag, smartList: activeSmart,
        onBrowse: () => onNavigate('Browse'),
        onClearFilter: () => { setSearch(''); setParams({ filter: null }) },
        onShowAll: () => setActiveTab('All'),
        onClearTag: () => setTag(null),
        onClearSmart: () => selectSmart(null),
      })
    : null

  // "Pick for me" (the app-wide picker, set to anime): on All or Plan to Watch
  const planCount = counts['Plan to Watch'] || 0
  const canPick   = list.signedIn && !loading && (activeTab === 'All' || activeTab === 'Plan to Watch') && planCount >= 1
  const canGaps   = list.signedIn && !loading && !loadError && anime.length > 0

  const pickBtn = canPick && (
    <button
      type="button"
      className="alf-ml-tool"
      onClick={() => openPickForMe({ realm: 'anime' })}
      aria-haspopup="dialog"
      style={toolPill(C.aurora, C.auroraSoft, C.borderAurora, isCompact)}
    >
      <DiceIcon size={14} />
      Pick for me
    </button>
  )
  const gapsBtn = canGaps && (
    <button
      type="button"
      className="alf-ml-tool"
      onClick={() => setGapsOpen(true)}
      aria-haspopup="dialog"
      aria-expanded={gapsOpen}
      title="Sequels you haven’t added, parts you skipped and totals that changed"
      style={toolPill(C.primary, C.primarySoft, C.borderPrimary, isCompact)}
    >
      <GapIcon size={14} />
      Find gaps
    </button>
  )

  const tabs = STATUS_TABS.map((tab) => (
    <StatusTab
      key={tab} label={tab}
      count={counts[tab] || 0}
      active={activeTab === tab}
      onClick={() => setActiveTab(tab)}
      isCompact={isCompact}
    />
  ))

  return (
    <div style={{ minWidth: 0 }}>
      <style>{`
        .alf-ml-search::placeholder { color: ${C.textDim}; font-style: italic; opacity: 1; }
        .alf-ml-search::-webkit-search-cancel-button { -webkit-appearance: none; display: none; }
        .alf-ml-tab { transition: transform .25s cubic-bezier(.16,1,.3,1); }
        .alf-ml-tab[aria-pressed="false"]:hover { transform: translateY(-2px); }
        .alf-ml-tab:active { transform: scale(.97); }
        .alf-ml-th:hover { color: ${C.text} !important; }
        .alf-ml-th-hint { opacity: .35; transition: opacity .2s; }
        .alf-ml-th:hover .alf-ml-th-hint, .alf-ml-th:focus-visible .alf-ml-th-hint { opacity: 1; }
        .alf-ml-row:hover td, .alf-ml-row:focus-visible td, .alf-ml-row:focus-within td { background: rgba(21,32,57,0.55); }
        .alf-ml-row:hover .alf-ml-title, .alf-ml-row:focus-visible .alf-ml-title, .alf-ml-row:focus-within .alf-ml-title { color: ${C.text} !important; }
        .alf-ml-gem { opacity: .3; transition: opacity .25s; }
        .alf-ml-row:hover .alf-ml-gem, .alf-ml-row:focus-visible .alf-ml-gem, .alf-ml-row:focus-within .alf-ml-gem { opacity: 1; }
        .alf-root .alf-ml-link { border-radius: 10px; }
        .alf-root .alf-ml-cardlink:focus-visible { outline-offset: -2px; }
        .alf-ml-sortchip:hover { color: ${C.text} !important; border-color: ${C.gold}88 !important; }
        .alf-ml-thumb img { transition: transform .5s cubic-bezier(.16,1,.3,1); }
        .alf-ml-row:hover .alf-ml-thumb img { transform: scale(1.08); }
        .alf-root .alf-ml-row:focus-visible { outline-offset: -2px; }
        .alf-ml-card { transition: transform .2s ease; }
        .alf-ml-card:active { transform: scale(.985); }
        .alf-ml-edit { transition: border-color .2s, background .2s, box-shadow .2s; }
        .alf-ml-edit:hover, .alf-ml-edit:focus-visible { border-color: ${C.gold} !important; background: ${C.goldSoft} !important; box-shadow: 0 0 14px ${C.gold}33; }
        .alf-ml-tool { transition: border-color .2s, box-shadow .2s, transform .2s; }
        .alf-ml-tool:hover { box-shadow: 0 0 14px currentColor; }
        .alf-ml-tool:active { transform: scale(.97); }
        .alf-ml-tagchip { transition: border-color .2s, background .2s; }
        .alf-ml-tagchip:hover { border-color: ${C.primary} !important; }
        .alf-ml-spin { animation: alf-ml-turn 6s linear infinite; }
        @keyframes alf-ml-turn { to { transform: rotate(360deg); } }
        @media (max-width: 560px) {
          .alf-root .alf-ml-chain .ysc-flip, .alf-root .alf-ml-chain .ysc-x, .alf-root .alf-ml-chain .ysc-reset { min-height: 44px; }
          .alf-root .alf-ml-chain .ysc-x { width: 44px; }
        }
        @media (prefers-reduced-motion: reduce) {
          .alf-ml-tab, .alf-ml-card, .alf-ml-thumb img, .alf-ml-tool { transition: none; }
          .alf-ml-spin { animation: none; }
        }
      `}</style>

      {/* ── Controls ── */}
      {isCompact ? (
        <div className="alf-section" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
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
              ref={sortBtnRef}
              type="button"
              onClick={() => setSortOpen(true)}
              aria-label="Sort"
              aria-haspopup="dialog"
              aria-expanded={sortOpen}
              style={{
                width: 46, height: 46, flexShrink: 0, borderRadius: '50%',
                display: 'grid', placeItems: 'center', padding: 0,
                background: sorted ? C.primarySoft : 'rgba(10,17,32,0.7)',
                border: `1px solid ${sorted ? C.primary + '77' : C.borderGold}`,
                color: sorted ? C.primary : C.gold,
                boxShadow: sorted ? `0 0 16px ${C.primary}33` : 'none',
                cursor: 'pointer',
                WebkitTapHighlightColor: 'transparent', touchAction: 'manipulation',
              }}
            ><SortIcon size={18} /></button>
          </div>
        </div>
      ) : (
        <div className="alf-section" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 14 }}>
          <div role="group" aria-label="Filter by status" style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            {tabs}
          </div>
          <FilterField value={searchQuery} onChange={setSearch} isCompact={false} />
        </div>
      )}

      {/* Smart lists, under the status tabs */}
      {list.signedIn && (
        <div style={{ marginTop: isCompact ? 10 : 14, minWidth: 0 }}>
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
        </div>
      )}

      {/* The tag being filtered on, with a way out */}
      {activeTag && (
        <div style={{ marginTop: 10, display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap', minWidth: 0 }}>
          <span style={{ fontFamily: FONT.display, fontSize: 10, letterSpacing: '0.22em', textTransform: 'uppercase', color: C.textDim }}>Tagged</span>
          <button
            type="button"
            className="alf-ml-tagchip"
            onClick={() => setTag(null)}
            aria-label={`Clear the tag filter #${activeTag}`}
            style={{
              display: 'inline-flex', alignItems: 'center', gap: 8, maxWidth: '100%', minWidth: 0,
              minHeight: isCompact ? 44 : 34, padding: '0 8px 0 14px', borderRadius: 999,
              fontSize: 13, color: C.primary, background: C.primarySoft,
              border: `1px solid ${C.primary}55`, cursor: 'pointer',
              WebkitTapHighlightColor: 'transparent', touchAction: 'manipulation',
            }}
          >
            <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', minWidth: 0 }}>#{activeTag}</span>
            <span aria-hidden="true" style={{ display: 'inline-grid', placeItems: 'center', width: 20, height: 20, borderRadius: '50%', background: `${C.primary}22`, flexShrink: 0 }}>
              <CloseIcon size={11} />
            </span>
          </button>
        </div>
      )}

      {/* Count (and, on desktop, the way back to "date added" order: the
          table's columns sort everything else) */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: isCompact && !canPick && !canGaps ? 'flex-end' : 'space-between', gap: 10, flexWrap: 'wrap', padding: isCompact ? '14px 0 0' : '18px 0 0', position: 'relative', zIndex: 4 }}>
        {isCompact && (pickBtn || gapsBtn) && (
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', minWidth: 0 }}>
            {pickBtn}{gapsBtn}
          </span>
        )}
        {!isCompact && (
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <button
            type="button"
            className="alf-ml-sortchip"
            onClick={sortByDateAdded}
            aria-pressed={byDateAdded}
            aria-label={byDateAdded
              ? `Sorted by date added, ${dirLabel('createdAt', chain[0].dir)}. Activate to reverse.`
              : 'Sort by date added only'}
            style={{
              display: 'inline-flex', alignItems: 'center', gap: 8,
              fontFamily: FONT.display, fontSize: 10.5, fontWeight: 700, letterSpacing: '0.2em', textTransform: 'uppercase',
              color: byDateAdded ? C.gold : C.textMuted,
              background: byDateAdded ? C.goldSoft : 'rgba(10,17,32,0.6)',
              border: `1px solid ${byDateAdded ? C.gold + '66' : C.borderGold}`,
              borderRadius: 999, padding: '0 14px', minHeight: 36, cursor: 'pointer',
              transition: 'color .2s, border-color .2s',
            }}
          >
            <CalendarIcon size={13} />
            Date added
            {byDateAdded ? <ArrowIcon dir={chain[0].dir} size={12} /> : <span style={{ opacity: 0.4, display: 'inline-flex' }}><SortBothIcon size={12} /></span>}
          </button>
          {/* Status has no column of its own (it's under each title) */}
          {(() => {
            const level = chain.findIndex(c => c.key === 'status')
            const on = level >= 0
            return (
              <button
                type="button"
                className="alf-ml-sortchip"
                onClick={() => toggle('status')}
                aria-pressed={on}
                aria-label={on
                  ? `Status: ${chain.length > 1 ? `sort level ${level + 1}, ` : ''}${dirLabel('status', chain[level].dir)}. Activate to reverse.`
                  : `Sort by status${isDefault ? '' : ', added as the next level'}`}
                style={{
                  display: 'inline-flex', alignItems: 'center', gap: 8,
                  fontFamily: FONT.display, fontSize: 10.5, fontWeight: 700, letterSpacing: '0.2em', textTransform: 'uppercase',
                  color: on ? C.gold : C.textMuted,
                  background: on ? C.goldSoft : 'rgba(10,17,32,0.6)',
                  border: `1px solid ${on ? C.gold + '66' : C.borderGold}`,
                  borderRadius: 999, padding: '0 14px', minHeight: 36, cursor: 'pointer',
                  transition: 'color .2s, border-color .2s',
                }}
              >
                Status
                {on ? <ArrowIcon dir={chain[level].dir} size={12} /> : <span style={{ opacity: 0.4, display: 'inline-flex' }}><SortBothIcon size={12} /></span>}
                {on && chain.length > 1 && <LevelBadge n={level + 1} />}
              </button>
            )
          })()}
          </span>
        )}
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 14, marginLeft: 'auto', flexWrap: 'wrap', justifyContent: 'flex-end', minWidth: 0 }}>
        {list.offline && !loading && <OfflineNote />}
        <ListViewSwitch view={view} onChange={setView} />
        {!isCompact && pickBtn}
        {!isCompact && gapsBtn}
        <span aria-live="polite" style={{ fontSize: 12, color: C.textDim, fontFamily: FONT.display, letterSpacing: '0.16em', textTransform: 'uppercase', display: 'inline-flex', alignItems: 'center', gap: 6 }}>
          {loading ? (
            // Not "0 entries" while the list is still on its way
            <>
              <span aria-hidden="true" style={{ display: 'inline-block', width: 22, height: 12, borderRadius: 4, ...shimmerBg }} />
              <span style={{ position: 'absolute', width: 1, height: 1, overflow: 'hidden', clip: 'rect(0 0 0 0)' }}>Loading</span>
              <span aria-hidden="true">entries</span>
            </>
          ) : (
            <>
              <span style={{ color: C.gold, fontWeight: 700 }}>{filtered.length}</span> entr{filtered.length !== 1 ? 'ies' : 'y'}
            </>
          )}
        </span>
        </span>
      </div>
      <KnotRule color={C.gold} style={{ marginTop: 10 }} />

      {/* The sort chain: "Sorted by ① Format ↑ then ② My Score ↓" */}
      {!loading && !loadError && anime.length > 0 && (
        <div className="alf-ml-chain" style={{ marginTop: 12 }}>
          <SortChainBar
            chain={chain}
            labels={SORT_LABELS}
            dirLabel={dirLabel}
            onFlip={toggle}
            onRemove={removeSort}
            onReset={resetSort}
            isDefault={isDefault}
            accent={C.gold}
            ink={C.textMuted}
            hint={!isCompact}
          />
        </div>
      )}

      {/* List / Table */}
      {loading ? (
        <div role="status" style={{ padding: '64px 16px', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 14 }}>
          <span className="alf-ml-spin" style={{ display: 'inline-flex' }}>
            <ElvenStar size={38} color={C.gold} strokeWidth={1.1} style={{ opacity: 0.6 }} />
          </span>
          <span style={{ fontFamily: FONT.story, fontStyle: 'italic', fontSize: 19, color: C.textMuted }}>
            Loading the realm…
          </span>
        </div>
      ) : loadError ? (
        <div role="alert" style={{ padding: '64px 24px', textAlign: 'center', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 16 }}>
          <RuneStone rune="ᚾ" color={C.red} size={44} />
          <div style={{ fontFamily: FONT.story, fontStyle: 'italic', fontSize: 20, color: C.textMuted }}>
            Could not load your list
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
      ) : view === 'grid' ? (
        <ListGrid
          entries={filtered}
          onEdit={setEditing}
          empty={<EmptyNotice hint={emptyHintNow} compact={isCompact} />}
        />
      ) : isCompact ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 14 }}>
          {filtered.length === 0 ? (
            <EmptyNotice hint={emptyHintNow} compact />
          ) : (
            filtered.map((a) => (
              <MobileAnimeCard key={a._id} anime={a} onEdit={() => setEditing(a)} onTag={setTag} />
            ))
          )}
        </div>
      ) : (
        <div className="alf-section" style={{ ...glass, marginTop: 18 }}>
          <Filigree color={C.gold} size={12} opacity={0.45} />
          <div style={{ overflowX: 'auto', borderRadius: 16 }}>
            <table style={{ width: '100%', minWidth: 990, borderCollapse: 'separate', borderSpacing: 0 }}>
              <thead>
                <tr>
                  {COLUMNS.map((col) => (
                    <HeaderCell key={col.key} col={col} chain={chain} onSort={handleSort} />
                  ))}
                </tr>
              </thead>
              <tbody>
                {filtered.length === 0
                  ? <EmptyState hint={emptyHintNow} />
                  : filtered.map((a, i) => (
                      <AnimeRow key={a._id} anime={a} index={i} onNavigate={onNavigate} onEdit={() => setEditing(a)} onTag={setTag} />
                    ))
                }
              </tbody>
            </table>
          </div>
        </div>
      )}

      {sortOpen && (
        <SortPopup
          chain={chain}
          isDefault={isDefault}
          onSort={handleSort}
          onReset={resetSort}
          onClose={closeSort}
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
