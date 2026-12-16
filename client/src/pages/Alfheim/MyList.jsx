// client/src/pages/Alfheim/MyList.jsx
import { useState, useEffect, useMemo } from 'react'
import { useIsCompact } from '../../hooks/useMediaQuery'
import axios from 'axios'

const API = '/api/media/anime'

const C = {
  bg:           '#050C10',
  surface:      '#0A1A20',
  surfaceHover: '#0E2228',
  input:        '#071318',
  primary:      '#5EEAD4',
  primarySoft:  'rgba(94,234,212,0.12)',
  aurora:       '#C084FC',
  green:        '#34D399',
  gold:         '#A3E635',
  red:          '#F87171',
  text:         '#E0F7F4',
  textMuted:    '#7ABFB8',
  textDim:      '#2E5A56',
  borderPrimary:'rgba(94,234,212,0.2)',
}

const STATUS_TABS = ['All', 'Watching', 'Completed', 'Plan to Watch', 'On Hold', 'Dropped']

const STATUS_COLOR = {
  Watching:        C.primary,
  Completed:       C.green,
  Dropped:         C.red,
  'Plan to Watch': C.aurora,
  'On Hold':       C.gold,
}

const FORMAT_COLOR = {
  Movie:   C.gold,
  OVA:     C.aurora,
  Special: C.green,
  Series:  C.primary,
}

const SORT_OPTIONS = [
  { key: 'createdAt',     label: 'Date Added' },
  { key: 'title',         label: 'Title' },
  { key: 'year',          label: 'Year' },
  { key: 'dateCompleted', label: 'Date Completed' },
  { key: 'rating',        label: 'My Score' },
  { key: 'rewatchCount',  label: 'Times Watched' },
]

const COLUMNS = [
  { key: 'index',         label: '#',         sortable: false, width: '52px'  },
  { key: 'cover',         label: 'Poster',    sortable: false, width: '100px', rune: 'ᛈ' },
  { key: 'title',         label: 'Title',     sortable: true,  width: 'auto',  rune: 'ᛏ' },
  { key: 'year',          label: 'Year',      sortable: true,  width: '90px',  rune: 'ᚢ' },
  { key: 'dateCompleted', label: 'Completed', sortable: true,  width: '150px', rune: 'ᛞ' },
  { key: 'format',        label: 'Format',    sortable: true,  width: '110px', rune: 'ᚠ' },
  { key: 'rewatchCount',  label: 'Rewatches', sortable: true,  width: '100px', rune: '⟳' },
  { key: 'rating',        label: 'My Score',  sortable: true,  width: '140px', rune: '★'  },
]

const TOTAL_COLUMNS = COLUMNS.length

function formatDate(iso) {
  if (!iso) return '—'
  return new Date(iso).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'UTC' })
}

function emptyMessage(status, searchQuery) {
  if (searchQuery) return `No results for "${searchQuery}"`
  if (status === 'All') return 'No entries yet in this realm'
  return `Nothing under "${status}" yet`
}

// ── Score display ─────────────────────────────────────────────────────────────
function ScoreDisplay({ rating }) {
  if (!rating) {
    return <span style={{ color: C.textDim, fontSize: '14px', fontFamily: '"Cinzel", serif' }}>—</span>
  }
  const color  = rating >= 8 ? C.green : rating >= 6 ? C.gold : rating >= 4 ? C.aurora : C.red
  const filled = Math.round(rating / 2)
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: '7px', justifyContent: 'center' }}>
      <div style={{ display: 'flex', gap: '2px' }}>
        {Array.from({ length: 5 }, (_, i) => (
          <span key={i} style={{ fontSize: '14px', color: i < filled ? color : C.textDim + '44', textShadow: i < filled ? `0 0 6px ${color}` : 'none' }}>★</span>
        ))}
      </div>
      <span style={{ fontFamily: '"Cinzel", serif', fontSize: '15px', fontWeight: 700, color, textShadow: `0 0 10px ${color}66` }}>
        {rating}
      </span>
    </div>
  )
}

function WatchCountDisplay({ count }) {
  const n = count || 0
  return (
    <span style={{
      fontFamily: '"Cinzel", serif', fontSize: '14px', fontWeight: 700,
      color: n > 0 ? C.primary : C.textDim,
    }}>
      {n > 0 && <span style={{ fontSize: '12px', marginRight: '3px', opacity: 0.7 }}>⟳</span>}
      {n}
    </span>
  )
}

function SortIndicator({ direction }) {
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', marginLeft: '6px', fontSize: '13px', color: C.primary }}>
      {direction === 'asc' ? '↑' : '↓'}
    </span>
  )
}

// ── Table header cell ─────────────────────────────────────────────────────────
function HeaderCell({ col, sortKey, sortDir, onSort }) {
  const [hovered, setHovered] = useState(false)
  const isActive = sortKey === col.key
  const isCentered = col.key === 'rating' || col.key === 'rewatchCount'
  return (
    <th
      onClick={() => col.sortable && onSort(col.key)}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      style={{
        width: col.width,
        padding: '16px 18px',
        textAlign: isCentered ? 'center' : 'left',
        fontFamily: '"Cinzel", serif',
        fontSize: '11px', letterSpacing: '0.25em', fontWeight: 700, textTransform: 'uppercase',
        color: isActive ? C.primary : hovered && col.sortable ? C.text : C.textMuted,
        background: isActive
          ? `linear-gradient(180deg, ${C.primarySoft}, transparent)`
          : hovered && col.sortable ? C.surfaceHover : 'transparent',
        borderTop: 'none', borderLeft: 'none',
        borderRight: col.key !== 'rating' ? `1px solid ${C.borderPrimary}` : 'none',
        borderBottom: `2px solid ${isActive ? C.primary : C.borderPrimary}`,
        cursor: col.sortable ? 'pointer' : 'default',
        userSelect: 'none', transition: 'all 0.2s ease', whiteSpace: 'nowrap',
      }}
    >
      {col.rune && <span style={{ color: C.gold + '66', marginRight: '6px', fontSize: '13px' }}>{col.rune}</span>}
      {col.label}
      {isActive && <SortIndicator direction={sortDir} />}
      {!isActive && col.sortable && hovered && (
        <span style={{ marginLeft: '6px', fontSize: '12px', color: C.textDim, opacity: 0.5 }}>↕</span>
      )}
    </th>
  )
}

// ── Anime row (desktop table) ───────────────────────────────────────────────
function AnimeRow({ anime, index, onNavigate }) {
  const [hovered, setHovered] = useState(false)
  const sc = STATUS_COLOR[anime.status] || C.textMuted
  const fc = FORMAT_COLOR[anime.format] || C.primary
  const canNavigate = !!anime.anilistId

  const goToInfo = () => { if (canNavigate) onNavigate('Info', anime.anilistId) }

  const tdBase = {
    borderBottom: `1px solid ${C.borderPrimary}33`,
    borderRight:  `1px solid ${C.borderPrimary}`,
    verticalAlign: 'middle',
  }

  return (
    <tr
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      style={{
        background: hovered
          ? `linear-gradient(90deg, ${sc}0a, ${C.surfaceHover}, ${C.surface})`
          : index % 2 === 0 ? C.surface : C.bg,
        borderLeft: `2px solid ${hovered ? sc : 'transparent'}`,
        transition: 'all 0.2s ease',
      }}
    >
      {/* # */}
      <td style={{ ...tdBase, padding: '0 18px', textAlign: 'center', width: '52px' }}>
        <span style={{ fontFamily: '"Cinzel", serif', fontSize: '13px', color: C.textDim }}>{index + 1}</span>
      </td>

      {/* Poster */}
      <td style={{ ...tdBase, padding: '8px 10px', width: '100px' }}>
        <div
          onClick={goToInfo}
          style={{
            width: '95px', height: '134px', background: C.input,
            border: `1px solid ${hovered && canNavigate ? sc + '99' : C.borderPrimary}`,
            overflow: 'hidden',
            cursor: canNavigate ? 'pointer' : 'default',
            transition: 'border-color 0.2s, box-shadow 0.2s',
            boxShadow: hovered && canNavigate ? `0 4px 16px ${sc}33` : 'none',
          }}
        >
          {anime.coverImage
            ? <img src={anime.coverImage} alt={anime.title} style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
            : <div style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '20px', color: C.textDim, background: `linear-gradient(135deg, ${C.surface}, ${C.bg})` }}>✦</div>
          }
        </div>
      </td>

      {/* Title + status */}
      <td style={{ ...tdBase, padding: '14px 18px' }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
          <span
            onClick={goToInfo}
            style={{
              fontSize: '16px', fontWeight: 600,
              color: hovered ? C.primary : C.text,
              cursor: canNavigate ? 'pointer' : 'default',
              transition: 'color 0.2s',
              textDecoration: hovered && canNavigate ? 'underline' : 'none',
              textDecorationColor: C.primary + '66',
              textUnderlineOffset: '3px',
              lineHeight: 1.3,
            }}
          >
            {anime.title}
          </span>
          {!canNavigate && (
            <span style={{ fontSize: '10px', color: C.textDim + '88', fontFamily: '"Cinzel", serif', letterSpacing: '0.1em' }}>
              (no AniList link — re-add to enable)
            </span>
          )}
          <span style={{ fontSize: '11px', letterSpacing: '0.12em', color: sc, padding: '4px 10px', border: `1px solid ${sc}55`, background: `${sc}10`, fontFamily: '"Cinzel", serif', whiteSpace: 'nowrap', alignSelf: 'flex-start' }}>
            {anime.status}
          </span>
        </div>
      </td>

      {/* Year */}
      <td style={{ ...tdBase, padding: '14px 18px', textAlign: 'center' }}>
        <span style={{ fontFamily: '"Cinzel", serif', fontSize: '15px', color: C.textMuted }}>{anime.year || '—'}</span>
      </td>

      {/* Date Completed */}
      <td style={{ ...tdBase, padding: '14px 18px' }}>
        <span style={{ fontSize: '13px', color: anime.dateCompleted ? C.textMuted : C.textDim, fontFamily: '"Cinzel", serif', letterSpacing: '0.03em' }}>
          {formatDate(anime.dateCompleted)}
        </span>
      </td>

      {/* Format */}
      <td style={{ ...tdBase, padding: '14px 18px', textAlign: 'center' }}>
        <span style={{ fontSize: '11px', letterSpacing: '0.12em', color: fc, padding: '4px 10px', border: `1px solid ${fc}55`, background: `${fc}10`, fontFamily: '"Cinzel", serif', whiteSpace: 'nowrap' }}>
          {anime.format || '—'}
        </span>
      </td>

      {/* Rewatches */}
      <td style={{ ...tdBase, padding: '14px 18px', textAlign: 'center' }}>
        <WatchCountDisplay count={anime.rewatchCount} />
      </td>

      {/* Score */}
      <td style={{ ...tdBase, borderRight: 'none', padding: '14px 18px', textAlign: 'center' }}>
        <ScoreDisplay rating={anime.rating} />
      </td>
    </tr>
  )
}

// ── Status tab ────────────────────────────────────────────────────────────────
function StatusTab({ label, count, active, onClick, isCompact }) {
  const [hovered, setHovered] = useState(false)
  const color = STATUS_COLOR[label] || C.primary
  return (
    <button
      onClick={onClick}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      style={{
        fontFamily: '"Cinzel", serif', fontSize: '11px',
        letterSpacing: '0.2em', textTransform: 'uppercase',
        color: active ? color : hovered ? C.text : C.textMuted,
        background: active ? `${color}15` : hovered ? C.surfaceHover : 'transparent',
        borderTop:    `1px solid ${active ? color + '55' : C.borderPrimary}`,
        borderLeft:   `1px solid ${active ? color + '55' : C.borderPrimary}`,
        borderRight:  `1px solid ${active ? color + '55' : C.borderPrimary}`,
        borderBottom: `2px solid ${active ? color : 'transparent'}`,
        padding: isCompact ? '11px 18px' : '10px 20px',
        minHeight: isCompact ? '44px' : 'auto',
        flexShrink: 0,
        cursor: 'pointer',
        transition: 'all 0.2s ease',
        display: 'flex', alignItems: 'center', gap: '8px', whiteSpace: 'nowrap',
        WebkitTapHighlightColor: 'transparent',
        touchAction: 'manipulation',
      }}
    >
      {label}
      {count > 0 && (
        <span style={{ fontSize: '10px', color: active ? color : C.textDim, background: active ? `${color}20` : C.surface, border: `1px solid ${active ? color + '44' : C.borderPrimary}`, padding: '1px 6px', borderRadius: '2px', fontWeight: 700, transition: 'all 0.2s' }}>
          {count}
        </span>
      )}
    </button>
  )
}

// ── Mobile floating card ─────────────────────────────────────────────────────
function MobileAnimeCard({ anime, onNavigate }) {
  const sc = STATUS_COLOR[anime.status] || C.textMuted
  const fc = FORMAT_COLOR[anime.format] || C.primary
  const canNavigate = !!anime.anilistId
  const rewatches = anime.rewatchCount || 0

  const meta = [anime.format, anime.year].filter(Boolean).join(' · ')

  return (
    <div
      onClick={() => canNavigate && onNavigate('Info', anime.anilistId)}
      role={canNavigate ? 'button' : undefined}
      style={{
        display: 'flex', gap: '12px',
        padding: '12px',
        background: C.surface,
        border: `1px solid ${C.borderPrimary}`,
        borderLeft: `3px solid ${sc}`,
        boxShadow: '0 4px 16px rgba(0,0,0,0.4)',
        cursor: canNavigate ? 'pointer' : 'default',
        WebkitTapHighlightColor: 'transparent',
        touchAction: 'manipulation',
      }}
    >
      <div style={{
        width: '76px', height: '108px', flexShrink: 0,
        background: C.input,
        border: `1px solid ${C.borderPrimary}`,
        overflow: 'hidden',
      }}>
        {anime.coverImage
          ? <img src={anime.coverImage} alt={anime.title} style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
          : <div style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '20px', color: C.textDim }}>✦</div>
        }
      </div>

      <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: '6px' }}>
        <span style={{
          fontSize: '14px', fontWeight: 600, color: C.text, lineHeight: 1.3,
          display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden',
        }}>{anime.title}</span>

        {meta && (
          <span style={{
            fontSize: '11px', color: fc, fontFamily: '"Cinzel", serif', letterSpacing: '0.05em',
            overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
          }}>
            {meta}
          </span>
        )}

        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginTop: 'auto', flexWrap: 'wrap' }}>
          {anime.rating ? (
            <span style={{ fontSize: '12px', color: C.gold, fontFamily: '"Cinzel", serif', fontWeight: 700 }}>
              ★ {anime.rating}
            </span>
          ) : (
            <span style={{ fontSize: '11px', color: C.textDim }}>—</span>
          )}

          {rewatches > 0 && (
            <span style={{ fontSize: '11px', color: C.primary, fontFamily: '"Cinzel", serif', fontWeight: 700 }}>
              ⟳ {rewatches}
            </span>
          )}

          {anime.dateCompleted && (
            <span style={{ fontSize: '10px', color: C.textDim, fontFamily: '"Cinzel", serif' }}>
              {formatDate(anime.dateCompleted)}
            </span>
          )}
        </div>

        <span style={{
          fontSize: '9px', letterSpacing: '0.1em', color: sc,
          padding: '2px 8px', border: `1px solid ${sc}55`, background: `${sc}12`,
          fontFamily: '"Cinzel", serif', alignSelf: 'flex-start',
        }}>{anime.status}</span>
      </div>
    </div>
  )
}

// ── Mobile sort popup ─────────────────────────────────────────────────────────
function SortPopup({ sortKey, sortDir, onSort, onClose }) {
  return (
    <div
      onClick={e => e.target === e.currentTarget && onClose()}
      style={{
        position: 'fixed', inset: 0, zIndex: 9999,
        background: 'rgba(5,12,16,0.88)', backdropFilter: 'blur(6px)',
        display: 'flex', alignItems: 'flex-end', justifyContent: 'center',
      }}
    >
      <div style={{
        width: '100%', maxWidth: '480px',
        background: C.surface, border: `1px solid ${C.borderPrimary}`,
        borderBottom: 'none',
        padding: '20px 20px calc(96px + env(safe-area-inset-bottom, 0px))',
        boxShadow: '0 -20px 60px rgba(0,0,0,0.6)',
        maxHeight: '80vh', overflowY: 'auto',
      }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '18px' }}>
          <span style={{ fontFamily: '"Cinzel", serif', fontSize: '12px', letterSpacing: '0.25em', color: C.primary }}>
            SORT BY
          </span>
          <button
            onClick={onClose}
            aria-label="Close"
            style={{ background: 'none', border: 'none', color: C.textDim, fontSize: '22px', cursor: 'pointer', padding: '4px 8px', WebkitTapHighlightColor: 'transparent' }}
          >×</button>
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
          {SORT_OPTIONS.map(opt => {
            const active = sortKey === opt.key
            return (
              <button
                key={opt.key}
                onClick={() => onSort(opt.key)}
                style={{
                  fontFamily: '"Cinzel", serif', fontSize: '11px', letterSpacing: '0.1em',
                  color: active ? C.primary : C.textMuted,
                  background: active ? C.primarySoft : 'transparent',
                  border: `1px solid ${active ? C.primary + '66' : C.borderPrimary}`,
                  padding: '10px 14px', minHeight: '40px', cursor: 'pointer',
                  display: 'flex', alignItems: 'center', gap: '6px',
                  WebkitTapHighlightColor: 'transparent', touchAction: 'manipulation',
                }}
              >
                {opt.label}
                {active && <span style={{ fontSize: '11px' }}>{sortDir === 'asc' ? '↑' : '↓'}</span>}
              </button>
            )
          })}
        </div>
      </div>
    </div>
  )
}

// ── Empty state ───────────────────────────────────────────────────────────────
function EmptyState({ status, searchQuery }) {
  return (
    <tr>
      <td colSpan={TOTAL_COLUMNS}>
        <div style={{ padding: '64px 24px', textAlign: 'center' }}>
          <div style={{ fontFamily: '"Cinzel", serif', fontSize: '32px', color: C.primary + '22', letterSpacing: '0.4em', marginBottom: '16px' }}>ᚨ</div>
          <div style={{ fontFamily: '"Cinzel", serif', fontSize: '13px', letterSpacing: '0.3em', color: C.textDim, textTransform: 'uppercase' }}>
            {emptyMessage(status, searchQuery)}
          </div>
        </div>
      </td>
    </tr>
  )
}

// ── Main MyList ───────────────────────────────────────────────────────────────
export default function MyList({ onNavigate }) {
  const [anime,       setAnime]       = useState([])
  const [loading,     setLoading]     = useState(true)
  const [loadError,   setLoadError]   = useState(false)
  const [reloadKey,   setReloadKey]   = useState(0)
  const [activeTab,   setActiveTab]   = useState('All')
  const [searchQuery, setSearch]      = useState('')
  const [focused,     setFocused]     = useState(false)
  const [sortKey,     setSortKey]     = useState('createdAt')
  const [sortDir,     setSortDir]     = useState('desc')
  const [sortOpen,    setSortOpen]    = useState(false)
  const isCompact = useIsCompact()

  useEffect(() => {
    axios.get(API)
      .then((r) => { setAnime(r.data); setLoadError(false) })
      .catch((err) => { console.error(err); setLoadError(true) })
      .finally(() => setLoading(false))
  }, [reloadKey])

  const retryLoad = () => {
    setLoading(true)
    setLoadError(false)
    setReloadKey((k) => k + 1)
  }

  const counts = useMemo(() => {
    const map = { All: anime.length }
    STATUS_TABS.slice(1).forEach((s) => { map[s] = anime.filter((a) => a.status === s).length })
    return map
  }, [anime])

  const handleSort = (key) => {
    if (sortKey === key) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'))
    } else {
      setSortKey(key)
      // Date Added is the default view: newest first
      setSortDir(key === 'createdAt' ? 'desc' : 'asc')
    }
  }

  const filtered = useMemo(() => {
    let list = anime

    if (activeTab !== 'All') list = list.filter((a) => a.status === activeTab)

    const q = searchQuery.trim().toLowerCase()
    if (q) list = list.filter((a) => a.title?.toLowerCase().includes(q))

    return [...list].sort((a, b) => {
      let aVal, bVal
      if (sortKey === 'rating') {
        aVal = a.rating ?? -1; bVal = b.rating ?? -1
      } else if (sortKey === 'rewatchCount') {
        aVal = a.rewatchCount ?? 0; bVal = b.rewatchCount ?? 0
      } else if (sortKey === 'dateCompleted') {
        aVal = a.dateCompleted ? new Date(a.dateCompleted).getTime() : 0
        bVal = b.dateCompleted ? new Date(b.dateCompleted).getTime() : 0
      } else if (sortKey === 'year') {
        aVal = a.year ?? 0; bVal = b.year ?? 0
      } else if (sortKey === 'createdAt') {
        aVal = a.createdAt ? new Date(a.createdAt).getTime() : 0
        bVal = b.createdAt ? new Date(b.createdAt).getTime() : 0
      } else {
        aVal = (a[sortKey] || '').toString().toLowerCase()
        bVal = (b[sortKey] || '').toString().toLowerCase()
      }
      if (aVal < bVal) return sortDir === 'asc' ? -1 : 1
      if (aVal > bVal) return sortDir === 'asc' ? 1 : -1
      return 0
    })
  }, [anime, activeTab, searchQuery, sortKey, sortDir])

  return (
    <div>
      <style>{`
        .hide-scroll::-webkit-scrollbar { display: none; }
        .hide-scroll { -ms-overflow-style: none; scrollbar-width: none; }
      `}</style>

      {/* ── Controls ── */}
      {isCompact ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <div className="hide-scroll" style={{ display: 'flex', gap: '6px', overflowX: 'auto', paddingBottom: '2px' }}>
            {STATUS_TABS.map((tab) => (
              <StatusTab
                key={tab} label={tab}
                count={counts[tab] || 0}
                active={activeTab === tab}
                onClick={() => setActiveTab(tab)}
                isCompact
              />
            ))}
          </div>

          <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
            <div style={{ position: 'relative', flex: 1, display: 'flex', alignItems: 'center', minWidth: 0 }}>
              <span style={{ position: 'absolute', left: '12px', color: focused ? C.primary : C.textDim, fontSize: '15px', pointerEvents: 'none' }}>⌕</span>
              <input
                placeholder="Filter by title..."
                value={searchQuery}
                onChange={(e) => setSearch(e.target.value)}
                onFocus={() => setFocused(true)}
                onBlur={() => setFocused(false)}
                inputMode="search"
                enterKeyHint="search"
                autoComplete="off"
                autoCorrect="off"
                spellCheck="false"
                style={{
                  paddingLeft: '34px', paddingRight: '28px',
                  height: '44px', width: '100%', boxSizing: 'border-box',
                  background: C.input,
                  border: `1px solid ${focused ? C.primary + '88' : C.borderPrimary}`,
                  color: C.text, fontSize: '13px',
                  fontFamily: '"Cinzel", serif', letterSpacing: '0.05em',
                  outline: 'none', transition: 'all 0.3s ease',
                }}
              />
              {searchQuery && (
                <button
                  onClick={() => setSearch('')}
                  aria-label="Clear search"
                  style={{
                    position: 'absolute', right: '4px',
                    background: 'none', border: 'none',
                    color: C.textDim, cursor: 'pointer', fontSize: '18px', lineHeight: 1,
                    padding: '10px', WebkitTapHighlightColor: 'transparent',
                  }}
                >×</button>
              )}
            </div>

            <button
              onClick={() => setSortOpen(true)}
              aria-label="Sort"
              style={{
                width: '44px', height: '44px', flexShrink: 0,
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                background: sortKey !== 'createdAt' ? C.primarySoft : C.surface,
                border: `1px solid ${sortKey !== 'createdAt' ? C.primary + '66' : C.borderPrimary}`,
                color: sortKey !== 'createdAt' ? C.primary : C.gold,
                fontSize: '16px', cursor: 'pointer',
                WebkitTapHighlightColor: 'transparent', touchAction: 'manipulation',
              }}
            >☰</button>
          </div>
        </div>
      ) : (
        <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', flexWrap: 'wrap', gap: '12px' }}>
          <div style={{ display: 'flex', gap: '4px', flexWrap: 'wrap' }}>
            {STATUS_TABS.map((tab) => (
              <StatusTab
                key={tab} label={tab}
                count={counts[tab] || 0}
                active={activeTab === tab}
                onClick={() => setActiveTab(tab)}
                isCompact={false}
              />
            ))}
          </div>

          <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
            <span style={{ position: 'absolute', left: '12px', color: focused ? C.primary : C.textDim, fontSize: '15px', pointerEvents: 'none', transition: 'color 0.2s' }}>⌕</span>
            <input
              placeholder="Filter by title..."
              value={searchQuery}
              onChange={(e) => setSearch(e.target.value)}
              onFocus={() => setFocused(true)}
              onBlur={() => setFocused(false)}
              style={{
                paddingLeft: '34px', paddingRight: '28px', height: '40px',
                width: focused ? '230px' : '180px',
                background: C.input,
                border: `1px solid ${focused ? C.primary + '88' : C.borderPrimary}`,
                color: C.text, fontSize: '13px',
                fontFamily: '"Cinzel", serif', letterSpacing: '0.05em',
                outline: 'none', transition: 'all 0.3s ease',
                boxShadow: focused ? `0 0 16px ${C.primarySoft}` : 'none',
              }}
            />
            {searchQuery && (
              <button
                onClick={() => setSearch('')}
                aria-label="Clear search"
                style={{ position: 'absolute', right: '10px', background: 'none', border: 'none', color: C.textDim, cursor: 'pointer', fontSize: '15px', lineHeight: 1, padding: 0 }}
                onMouseEnter={(e) => { e.currentTarget.style.color = C.text }}
                onMouseLeave={(e) => { e.currentTarget.style.color = C.textDim }}
              >×</button>
            )}
          </div>
        </div>
      )}

      {/* Count */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', padding: '10px 0 0' }}>
        <span style={{ fontSize: '13px', color: C.textDim, fontFamily: '"Cinzel", serif', letterSpacing: '0.1em' }}>
          <span style={{ color: C.primary }}>{filtered.length}</span> entr{filtered.length !== 1 ? 'ies' : 'y'}
        </span>
      </div>

      {/* Divider */}
      <div style={{ height: '1px', margin: '12px 0 0', background: `linear-gradient(to right, ${C.primary}88, ${C.aurora}44, transparent)` }} />

      {/* List / Table */}
      {loading ? (
        <div style={{ padding: '64px', textAlign: 'center', fontFamily: '"Cinzel", serif', fontSize: '13px', letterSpacing: '0.3em', color: C.textDim }}>
          Loading the realm...
        </div>
      ) : loadError ? (
        <div style={{ padding: '64px 24px', textAlign: 'center' }}>
          <div style={{ fontFamily: '"Cinzel", serif', fontSize: '32px', color: C.red + '55', letterSpacing: '0.4em', marginBottom: '16px' }}>ᚨ</div>
          <div style={{ fontFamily: '"Cinzel", serif', fontSize: '13px', letterSpacing: '0.3em', color: C.red, textTransform: 'uppercase', marginBottom: '20px' }}>
            Could not load your list
          </div>
          <button
            onClick={retryLoad}
            style={{
              fontFamily: '"Cinzel", serif', fontSize: '11px', letterSpacing: '0.2em',
              color: C.primary, background: C.primarySoft,
              border: `1px solid ${C.primary}55`,
              padding: '10px 24px', cursor: 'pointer',
            }}
          >
            Retry
          </button>
        </div>
      ) : isCompact ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', marginTop: '14px' }}>
          {filtered.length === 0 ? (
            <div style={{ padding: '48px 16px', textAlign: 'center' }}>
              <div style={{ fontFamily: '"Cinzel", serif', fontSize: '28px', color: C.primary + '22', letterSpacing: '0.4em', marginBottom: '14px' }}>ᚨ</div>
              <div style={{ fontFamily: '"Cinzel", serif', fontSize: '12px', letterSpacing: '0.25em', color: C.textDim, textTransform: 'uppercase' }}>
                {emptyMessage(activeTab, searchQuery)}
              </div>
            </div>
          ) : (
            filtered.map((a) => (
              <MobileAnimeCard key={a._id} anime={a} onNavigate={onNavigate} />
            ))
          )}
        </div>
      ) : (
        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', borderSpacing: 0 }}>
            <thead>
              <tr style={{ background: `linear-gradient(180deg, ${C.surface}, ${C.bg})` }}>
                {COLUMNS.map((col) => (
                  <HeaderCell key={col.key} col={col} sortKey={sortKey} sortDir={sortDir} onSort={handleSort} />
                ))}
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0
                ? <EmptyState status={activeTab} searchQuery={searchQuery} />
                : filtered.map((a, i) => (
                    <AnimeRow key={a._id} anime={a} index={i} onNavigate={onNavigate} />
                  ))
              }
            </tbody>
          </table>
        </div>
      )}

      {sortOpen && (
        <SortPopup
          sortKey={sortKey}
          sortDir={sortDir}
          onSort={handleSort}
          onClose={() => setSortOpen(false)}
        />
      )}
    </div>
  )
}