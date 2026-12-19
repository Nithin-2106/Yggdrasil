// client/src/pages/Alfheim/MyList.jsx
import { useState, useEffect, useMemo, useRef, useCallback, useId } from 'react'
import { Link, useLocation, useNavigationType, useSearchParams } from 'react-router-dom'
import { useIsCompact, useMediaQuery } from '../../hooks/useMediaQuery'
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
import { entryMatchesQuery } from '../../utils/entryTitles'
import MyListToolbar from '../../components/MyListToolbar'
import { ListGrid } from './MyListGrid'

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

// The poster thumbnail sits inside the Title cell. Every realm's table has
// the same order: #, Title, Progress, (realm column), Year, Added,
// Completed, Format, Rewatches, My Score, Actions.
const COLUMNS = [
  { key: 'index',         label: '#',         sortable: false, width: 48,   align: 'center' },
  { key: 'title',         label: 'Title',     sortable: true,  width: 'auto', align: 'left' },
  { key: 'progress',      label: 'Progress',  sortable: true,  width: 124,  align: 'center' },
  { key: 'year',          label: 'Year',      sortable: true,  width: 72,   align: 'center' },
  { key: 'createdAt',     label: 'Added',     sortable: true,  width: 124,  align: 'left'   },
  { key: 'dateCompleted', label: 'Completed', sortable: true,  width: 124,  align: 'left'   },
  { key: 'format',        label: 'Format',    sortable: true,  width: 104,  align: 'center' },
  { key: 'rewatchCount',  label: 'Rewatches', sortable: true,  width: 108,  align: 'center' },
  { key: 'rating',        label: 'My Score',  sortable: true,  width: 136,  align: 'center' },
  { key: 'edit',          label: 'Actions',   sortable: false, width: 72,   align: 'center' },
]
// Narrower desktops (below 1340px) drop the lowest-value columns so the
// table fits without sideways scrolling; their sorts stay in the Sort sheet.
const NARROW_HIDDEN = new Set(['dateCompleted', 'format', 'rewatchCount'])
const NARROW_QUERY  = '(max-width: 1339px)'
const NARROW_COLUMNS = COLUMNS.filter(c => !NARROW_HIDDEN.has(c.key))
// The table never squeezes the title below 230px
const tableMinWidth = cols => cols.reduce((sum, c) => sum + (typeof c.width === 'number' ? c.width : 230), 0)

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
          className="alf-ml-th"
          onClick={() => onSort(col.key)}
          aria-label={isActive
            ? `${col.label}: ${showLevel ? `sort level ${level + 1}, ` : ''}${dirLabel(col.key, sortDir)}. Activate to reverse.`
            : `Sort by ${col.label}${chain.length === 1 && chain[0].key === DEFAULT_CHAIN[0].key && chain[0].dir === DEFAULT_CHAIN[0].dir ? '' : ', added as the next level'}`}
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
          <span className={isActive ? undefined : 'alf-ml-th-hint'} style={{ display: 'inline-flex', alignItems: 'center', gap: 3, color: isActive ? C.gold : C.textDim }}>
            {isActive ? <ArrowIcon dir={sortDir} size={12} /> : <SortBothIcon size={12} />}
            {showLevel && <LevelBadge n={level + 1} />}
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
  if (!at || Number.isNaN(new Date(at).getTime())) {
    return <span style={{ color: C.textDim, fontSize: 14, fontFamily: FONT.display }}>—</span>
  }
  return (
    <RelativeDate
      at={at}
      prefix=""
      style={{ fontSize: 13, color: C.textMuted, fontFamily: FONT.display, letterSpacing: '0.03em' }}
    />
  )
}

// A whole row/card that opens the editor. Enter/Space only count when the
// row itself has focus: on a button inside it (a tag) they do that button's
// job, not open the editor.
function editTarget(onEdit, title) {
  const props = clickable(onEdit, true, { role: 'button' })
  return {
    ...props,
    onKeyDown: e => { if (e.target === e.currentTarget) props.onKeyDown(e) },
    'aria-label': `Edit ${title}`,
  }
}

// ── Anime row (desktop table) ───────────────────────────────────────────────
function AnimeRow({ anime, index, onNavigate, onEdit, onTag, narrow }) {
  const sc = STATUS_COLOR[anime.status] || C.textMuted
  const canNavigate = !!anime.anilistId

  const td = { padding: '12px', borderBottom: '1px solid rgba(255,255,255,0.05)', verticalAlign: 'middle' }

  // With an AniList link, the poster + title is a real link (new tab,
  // middle-click) and a click anywhere else on the row opens the title too.
  // Without one, the row opens the editor instead of being dead.
  const rowProps = canNavigate
    ? { onClick: e => { if (!e.target.closest('a, button')) onNavigate('Info', anime.anilistId) } }
    : editTarget(onEdit, anime.title)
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
              {anime.pendingSync && <SyncMarker entry={anime} />}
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
        <AddedCell at={anime.createdAt} />
      </td>

      {!narrow && (
        <td style={td}>
          <span style={{ fontSize: 13, color: anime.dateCompleted ? C.textMuted : C.textDim, fontFamily: FONT.display, letterSpacing: '0.03em', whiteSpace: 'nowrap' }}>
            {formatDate(anime.dateCompleted)}
          </span>
        </td>
      )}

      {!narrow && (
        <td style={{ ...td, textAlign: 'center' }}>
          <FormatBadge format={anime.format} />
        </td>
      )}

      {!narrow && (
        <td style={{ ...td, textAlign: 'center' }}>
          <WatchCountDisplay count={anime.rewatchCount} />
        </td>
      )}

      <td style={{ ...td, textAlign: 'center' }}>
        <ScoreDisplay rating={anime.rating} />
      </td>

      <td style={{ ...td, textAlign: 'center' }}>
        <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center' }}>
          <EditButton title={anime.title} onEdit={onEdit} />
        </div>
      </td>
    </tr>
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
      {...(canNavigate ? {} : editTarget(onEdit, anime.title))}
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
      </div>
    </div>
  )
}

// ── Sort popup (glass sheet) ─────────────────────────────────────────────────
// Builds the same chain as the table headers: each option tapped becomes
// the next level (the first replaces the default order), tapping one that's
// already in the chain reverses it.
function SortPopup({ chain, isDefault, onSort, onReset, onClose, isCompact }) {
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

function EmptyState({ hint, colSpan }) {
  return (
    <tr>
      <td colSpan={colSpan}>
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
  const { chain, isDefault, toggle, remove: removeSort, reset: resetSort } = useSortChain('alfheim', {
    validKeys: SORT_KEYS, defaultChain: DEFAULT_CHAIN, defaultDir,
  })
  // The text field keeps its own state and reaches the URL after a pause
  const [searchQuery, setSearch]      = useState(() => searchParams.get('filter') || '')
  // A new visit from outside (the My List nav link, Back/Forward) brings its
  // own filter text; our own edits replace the entry, so they're skipped.
  const location = useLocation()
  const navType  = useNavigationType()
  const [seenKey, setSeenKey] = useState(location.key)
  if (seenKey !== location.key) {
    setSeenKey(location.key)
    const urlFilter = searchParams.get('filter') || ''
    if (navType !== 'REPLACE' && urlFilter !== searchQuery) setSearch(urlFilter)
  }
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
    // The app-wide matcher: accents, punctuation and word order don't
    // matter, small typos are forgiven, "aot" finds Attack on Titan; every
    // title the entry stores counts
    if (searchQuery.trim()) list = list.filter((a) => entryMatchesQuery(a, searchQuery))
    return list
  }, [anime, activeTag, searchQuery])

  const counts = useMemo(() => {
    const map = { All: narrowedList.length }
    STATUS_TABS.slice(1).forEach((s) => { map[s] = narrowedList.filter((a) => a.status === s).length })
    return map
  }, [narrowedList])

  // A column/option: the first replaces the default order, each further one
  // sorts within the ones before it, one already chosen reverses
  const handleSort = toggle

  // Closing the sort sheet hands focus back to the button that opened it
  // (useDialog in the sheet does that)
  const closeSort = useCallback(() => setSortOpen(false), [])

  const filtered = useMemo(() => {
    let list = narrowedList

    if (activeSmart) list = list.filter((a) => matchesRules(a, activeSmart.rules))
    else if (activeTab !== 'All') list = list.filter((a) => a.status === activeTab)

    return [...list].sort(compareByChain(chain, sortValue, tieBreak))
  }, [narrowedList, activeTab, activeSmart, chain])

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
  const hasPlanned = useMemo(() => anime.some((a) => a.status === 'Plan to Watch'), [anime])
  const canPick   = list.signedIn && !loading && (activeTab === 'All' || activeTab === 'Plan to Watch') && hasPlanned
  const canGaps   = list.signedIn && !loading && !loadError && anime.length > 0

  const tabs = STATUS_TABS.map((tab) => ({
    key: tab, label: tab, count: counts[tab] || 0,
    color: STATUS_CONFIG[tab].color, rune: STATUS_CONFIG[tab].rune,
  }))
  const listReady = !loading && !loadError && anime.length > 0

  return (
    <div style={{ minWidth: 0 }}>
      <style>{`
        .alf-ml-th:hover { color: ${C.text} !important; }
        .alf-ml-th-hint { opacity: .35; transition: opacity .2s; }
        .alf-ml-th:hover .alf-ml-th-hint, .alf-ml-th:focus-visible .alf-ml-th-hint { opacity: 1; }
        .alf-ml-row:hover td, .alf-ml-row:focus-visible td, .alf-ml-row:focus-within td { background: rgba(21,32,57,0.55); }
        .alf-ml-row:hover .alf-ml-title, .alf-ml-row:focus-visible .alf-ml-title, .alf-ml-row:focus-within .alf-ml-title { color: ${C.text} !important; }
        .alf-ml-gem { opacity: .3; transition: opacity .25s; }
        .alf-ml-row:hover .alf-ml-gem, .alf-ml-row:focus-visible .alf-ml-gem, .alf-ml-row:focus-within .alf-ml-gem { opacity: 1; }
        .alf-root .alf-ml-link { border-radius: 10px; }
        .alf-root .alf-ml-cardlink:focus-visible { outline-offset: -2px; }
        .alf-ml-thumb img { transition: transform .5s cubic-bezier(.16,1,.3,1); }
        .alf-ml-row:hover .alf-ml-thumb img { transform: scale(1.08); }
        .alf-root .alf-ml-row:focus-visible { outline-offset: -2px; }
        .alf-ml-card { transition: transform .2s ease; }
        .alf-ml-card:active { transform: scale(.985); }
        .alf-ml-edit { transition: border-color .2s, background .2s, box-shadow .2s; }
        .alf-ml-edit:hover, .alf-ml-edit:focus-visible { border-color: ${C.gold} !important; background: ${C.goldSoft} !important; box-shadow: 0 0 14px ${C.gold}33; }
        .alf-ml-spin { animation: alf-ml-turn 6s linear infinite; }
        @keyframes alf-ml-turn { to { transform: rotate(360deg); } }
        @media (prefers-reduced-motion: reduce) {
          .alf-ml-card, .alf-ml-thumb img { transition: none; }
          .alf-ml-spin { animation: none; }
        }
      `}</style>

      {/* ── Controls: tabs · filter + tools · smart lists · sort order ── */}
      <div className="alf-section">
        <MyListToolbar
          theme={C}
          tabs={tabs}
          activeTab={activeTab}
          onTab={setActiveTab}
          search={searchQuery}
          onSearch={setSearch}
          sort={{ onOpen: () => setSortOpen(true), open: sortOpen, lit: !isDefault, label: 'Sort' }}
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
          chain={listReady ? (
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
              hint={!isCompact && view !== 'grid'}
            />
          ) : null}
          note={list.offline && !loading ? <OfflineNote /> : null}
          count={loadError ? null : { loading, n: filtered.length }}
        />
      </div>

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
          onTag={setTag}
          isCompact={isCompact}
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
            <table style={{ width: '100%', minWidth: tableMinWidth(columns), borderCollapse: 'separate', borderSpacing: 0 }}>
              <thead>
                <tr>
                  {columns.map((col) => (
                    <HeaderCell key={col.key} col={col} chain={chain} onSort={handleSort} />
                  ))}
                </tr>
              </thead>
              <tbody>
                {filtered.length === 0
                  ? <EmptyState hint={emptyHintNow} colSpan={columns.length} />
                  : filtered.map((a, i) => (
                      <AnimeRow key={a._id} anime={a} index={i} onNavigate={onNavigate} onEdit={() => setEditing(a)} onTag={setTag} narrow={narrow} />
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
