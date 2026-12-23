// The controls above My List, one blueprint for all three realms (only the
// palette differs):
//
//   1. status tabs: one segmented strip with counts (scrolls sideways on
//      phones, no visible scrollbar)
//   2. title filter on the left; on the right Sort & filter, List/Covers, Pick for me
//      and Find gaps (phones: Sort & filter and the view switch sit beside the
//      filter, Pick for me / Find gaps get a row of their own)
//   3. smart lists (quiet chips) and the active #tag
//   4. the offline note and the entry count
//
// The realm passes its palette (`theme`, the C object every realm exports)
// and its own pieces (smart list bar); the layout lives here and
// in MyListToolbar.css.
import { useCallback, useEffect, useLayoutEffect, useRef } from 'react'
import { themeVars } from './featureTheme'
import './MyListToolbar.css'

const svg = { width: 16, height: 16, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true, focusable: 'false' }
const SearchIcon = () => <svg {...svg}><circle cx="10.5" cy="10.5" r="6.5" /><path d="M15.5 15.5L21 21" /></svg>
const CloseIcon = ({ size = 14 }) => <svg {...svg} width={size} height={size} strokeWidth={2}><path d="M6 6l12 12M18 6L6 18" /></svg>
const SortIcon = () => <svg {...svg}><path d="M4 7h16M7 12h10M10 17h4" /></svg>
const ListIcon = () => <svg {...svg}><path d="M9 6h11M9 12h11M9 18h11" /><circle cx="4.5" cy="6" r="1" fill="currentColor" stroke="none" /><circle cx="4.5" cy="12" r="1" fill="currentColor" stroke="none" /><circle cx="4.5" cy="18" r="1" fill="currentColor" stroke="none" /></svg>
const GridIcon = () => <svg {...svg}><rect x="4" y="4" width="6.5" height="7" rx="1.4" /><rect x="13.5" y="4" width="6.5" height="7" rx="1.4" /><rect x="4" y="13" width="6.5" height="7" rx="1.4" /><rect x="13.5" y="13" width="6.5" height="7" rx="1.4" /></svg>
const DiceIcon = () => (
  <svg {...svg}>
    <rect x="4" y="4" width="16" height="16" rx="3.5" />
    <circle cx="9" cy="9" r="1.15" fill="currentColor" stroke="none" /><circle cx="15" cy="15" r="1.15" fill="currentColor" stroke="none" />
    <circle cx="15" cy="9" r="1.15" fill="currentColor" stroke="none" /><circle cx="9" cy="15" r="1.15" fill="currentColor" stroke="none" />
  </svg>
)
// A chain with a missing link: the gap check
const GapIcon = () => (
  <svg {...svg}>
    <path d="M9.5 14.5l-2 2a3.5 3.5 0 0 1-5-5l3-3a3.5 3.5 0 0 1 5 0" />
    <path d="M14.5 9.5l2-2a3.5 3.5 0 0 1 5 5l-3 3a3.5 3.5 0 0 1-5 0" />
  </svg>
)

function vars(C) {
  return {
    ...themeVars(C),
    '--ymt-bg': C.bg,
    '--ymt-surface': C.surface,
    '--ymt-surface-2': C.surfaceHover,
    '--ymt-text': C.text,
    '--ymt-muted': C.textMuted,
    '--ymt-accent': C.primary,
    '--ymt-gold': C.gold,
    '--ymt-aurora': C.aurora,
  }
}

// ── 1. Status tabs ──────────────────────────────────────────────────────────
// The chosen tab's highlight is one pill behind the strip that slides from
// tab to tab (All → On Hold glides across). It is measured from the chosen
// button, so it follows the strip when it scrolls or wraps, when a count or
// a web font changes a tab's width, and when the window resizes. Reduced
// motion: it jumps instead (MyListToolbar.css).
function StatusStrip({ tabs, active, onChange }) {
  const ref = useRef(null)
  const pillRef = useRef(null)
  const placedFor = useRef(null)

  // animate: slide from where the pill is; otherwise snap there (first
  // paint, resizes, font swaps)
  const place = useCallback(animate => {
    const strip = ref.current
    const pill = pillRef.current
    if (!strip || !pill) return
    const on = strip.querySelector('.ymt-tab[aria-pressed="true"]')
    if (!on) {
      pill.style.opacity = '0'
      delete strip.dataset.pill
      return
    }
    if (!animate) pill.style.transition = 'none'
    // Sub-pixel exact, in the strip's scrolled content coordinates
    const box = strip.getBoundingClientRect()
    const r = on.getBoundingClientRect()
    const x = r.left - box.left - strip.clientLeft + strip.scrollLeft
    const y = r.top - box.top - strip.clientTop + strip.scrollTop
    pill.style.width = `${r.width}px`
    pill.style.height = `${r.height}px`
    pill.style.transform = `translate(${x}px, ${y}px)`
    pill.style.setProperty('--tc', on.style.getPropertyValue('--tc'))
    pill.style.opacity = '1'
    strip.dataset.pill = 'on'
    if (!animate) {
      void pill.offsetWidth // commit the snap before transitions come back
      pill.style.transition = ''
    }
  }, [])

  // Before paint, so the highlight never shows in the wrong place. Only when
  // the chosen tab (or the set of tabs) changes: re-placing on every render
  // would cancel a slide still under way. Width changes are the observers' job.
  const tabKeys = tabs.map(t => t.key).join('|')
  useLayoutEffect(() => {
    const animate = placedFor.current != null && placedFor.current !== active
    placedFor.current = active
    place(animate)
  }, [active, tabKeys, place])

  // Sizes that change without a render: window resizes, fonts loading
  useEffect(() => {
    const strip = ref.current
    if (!strip) return
    const again = () => place(false)
    let ro
    if (typeof ResizeObserver !== 'undefined') {
      ro = new ResizeObserver(again)
      ro.observe(strip)
      strip.querySelectorAll('.ymt-tab').forEach(b => ro.observe(b))
    } else {
      window.addEventListener('resize', again)
    }
    const fonts = typeof document !== 'undefined' ? document.fonts : null
    let alive = true
    fonts?.ready?.then(() => { if (alive) again() })
    fonts?.addEventListener?.('loadingdone', again)
    return () => {
      alive = false
      ro?.disconnect()
      window.removeEventListener('resize', again)
      fonts?.removeEventListener?.('loadingdone', again)
    }
  }, [place, tabKeys])

  // Phones: keep the chosen tab in view (it may sit past the right edge)
  useEffect(() => {
    const strip = ref.current
    const on = strip?.querySelector('[aria-pressed="true"]')
    if (!strip || !on || strip.scrollWidth <= strip.clientWidth) return
    const left = on.offsetLeft - (strip.clientWidth - on.offsetWidth) / 2
    strip.scrollLeft = Math.max(0, left)
  }, [active])
  return (
    <div className="ymt-tabs" role="group" aria-label="Filter by status" ref={ref}>
      <span className="ymt-tab-pill" ref={pillRef} aria-hidden="true" />
      {tabs.map(t => {
        const on = t.key === active
        return (
          <button
            key={t.key}
            type="button"
            className="ymt-tab"
            aria-pressed={on}
            onClick={() => onChange(t.key)}
            style={{ '--tc': t.color }}
          >
            {t.rune && <span className="ymt-tab-rune" aria-hidden="true">{t.rune}</span>}
            <span className="ymt-tab-label">{t.label}</span>
            <span className="ymt-tab-count">
              {t.count}<span className="ymt-sr"> {t.count === 1 ? 'title' : 'titles'}</span>
            </span>
          </button>
        )
      })}
    </div>
  )
}

// ── 2. Title filter ─────────────────────────────────────────────────────────
function SearchField({ value, onChange, placeholder }) {
  return (
    <div className="ymt-search">
      <span className="ymt-search-icon"><SearchIcon /></span>
      <input
        type="search"
        aria-label="Filter your list by title"
        placeholder={placeholder}
        value={value}
        onChange={e => onChange(e.target.value)}
        inputMode="search"
        enterKeyHint="search"
        autoComplete="off"
        autoCorrect="off"
        spellCheck="false"
      />
      {value && (
        <button type="button" className="ymt-search-clear" onClick={() => onChange('')} aria-label="Clear filter">
          <CloseIcon size={13} />
        </button>
      )}
    </div>
  )
}

/** A filter that is on, with an × to clear it: "Tagged #cosy". */
function FilterChip({ kind, value, label, onClear }) {
  return (
    <button type="button" className="ymt-tag" onClick={onClear} aria-label={label} title="Clear this filter">
      <span className="ymt-tag-k" aria-hidden="true">{kind}</span>
      <span className="ymt-tag-v">{value}</span>
      <span className="ymt-tag-x" aria-hidden="true"><CloseIcon size={11} /></span>
    </button>
  )
}

function ViewSwitch({ view, onChange }) {
  return (
    <div className="ymt-seg" role="group" aria-label="Layout">
      <button type="button" aria-pressed={view !== 'grid'} onClick={() => onChange('list')} aria-label="Show as a list" title="List">
        <ListIcon />
      </button>
      <button type="button" aria-pressed={view === 'grid'} onClick={() => onChange('grid')} aria-label="Show as covers" title="Covers">
        <GridIcon />
      </button>
    </div>
  )
}

/**
 * <MyListToolbar theme={C}
 *   tabs={[{ key, label, count, color, rune }]} activeTab onTab
 *   search onSearch
 *   sort={{ onOpen, lit, open }}
 *   view onView                       ('list' | 'grid')
 *   pick={{ onClick } | null} gaps={{ onClick, open, title } | null} gapsRef
 *   smart={<SmartListBar …/> | null} tag onClearTag
 *   week={{ label, onClear } | null}  (This Week's statuses, shown together)
 *   note={<OfflineNote/> | null}
 *   count={{ loading, n } | null} />
 */
export default function MyListToolbar({
  theme, tabs, activeTab, onTab,
  search, onSearch,
  sort, view, onView, pick, gaps, gapsRef,
  smart, tag, onClearTag, week,
  note, count,
}) {
  return (
    <section className="ymt" style={vars(theme)} aria-label="List controls">
      <StatusStrip tabs={tabs} active={activeTab} onChange={onTab} />

      <div className="ymt-bar">
        <SearchField value={search} onChange={onSearch} placeholder="Filter by title…" />
        <div className="ymt-tools">
          {sort && (
            <button
              type="button"
              className={`ymt-btn ymt-sort${sort.lit ? ' is-lit' : ''}`}
              onClick={sort.onOpen}
              aria-haspopup="dialog"
              aria-expanded={!!sort.open}
              aria-label={`Sort & filter${sort.lit ? ' (changed)' : ''}`}
              title="Sort & filter"
            >
              <SortIcon /><span className="ymt-btn-text">Sort &amp; filter</span>
              {sort.lit && <span className="ymt-dot" aria-hidden="true" />}
            </button>
          )}
          {onView && <ViewSwitch view={view} onChange={onView} />}
          {(pick || gaps) && (
            <div className="ymt-actions">
              {pick && (
                <button type="button" className="ymt-btn ymt-pick" onClick={pick.onClick} aria-haspopup="dialog">
                  <DiceIcon /><span>Pick for me</span>
                </button>
              )}
              {gaps && (
                <button
                  ref={gapsRef}
                  type="button"
                  className="ymt-btn ymt-gaps"
                  onClick={gaps.onClick}
                  aria-haspopup="dialog"
                  aria-expanded={!!gaps.open}
                  title={gaps.title}
                >
                  <GapIcon /><span>Find gaps</span>
                </button>
              )}
            </div>
          )}
        </div>
      </div>

      {(smart || tag || week) && (
        <div className="ymt-sub">
          {smart && <div className="ymt-smart">{smart}</div>}
          {week && <FilterChip kind="Showing" value={week.label} label={`Showing ${week.label}. Show every status`} onClear={week.onClear} />}
          {tag && <FilterChip kind="Tagged" value={`#${tag}`} label={`Showing titles tagged ${tag}. Clear the tag filter`} onClear={onClearTag} />}
        </div>
      )}

      {(note || count) && (
        <div className="ymt-meta">
          <div className="ymt-meta-end">
            {note}
            {count && (
              <span className="ymt-count" aria-live="polite">
                {count.loading
                  ? <><span className="ymt-shimmer" aria-hidden="true" /><span className="ymt-sr">Loading</span> entries</>
                  : <><b>{count.n}</b> entr{count.n === 1 ? 'y' : 'ies'}</>}
              </span>
            )}
          </div>
        </div>
      )}
    </section>
  )
}
