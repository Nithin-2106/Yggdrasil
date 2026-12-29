// What stands over My List: its name with what it can do for you, then, in the
// hall itself, the statuses and one row of controls. The same in every realm.
import { useEffect, useMemo, useRef, useState } from 'react'
import { DRAGON } from '../saga/ornament'
import { describeRules, matchesRules, useSmartLists } from '../../utils/smartLists'

const Icon = ({ children }) => <svg className="ml-i" viewBox="0 0 24 24" aria-hidden="true" focusable="false">{children}</svg>
const dot = (x, y, r = 1.2) => <circle cx={x} cy={y} r={r} fill="currentColor" stroke="none" />
const ICON = {
  find: <Icon><circle cx="10.5" cy="10.5" r="6.5" /><path d="M15.5 15.5L21 21" /></Icon>,
  close: <Icon><path d="M6 6l12 12M18 6L6 18" /></Icon>,
  sort: <Icon><path d="M4 7h16M7 12h10M10 17h4" /></Icon>,
  list: <Icon><path d="M9 6h11M9 12h11M9 18h11" />{dot(4.5, 6)}{dot(4.5, 12)}{dot(4.5, 18)}</Icon>,
  grid: <Icon><path d="M4 4h6.5v7H4zM13.5 4H20v7h-6.5zM4 13.5h6.5v7H4zM13.5 13.5H20v7h-6.5z" /></Icon>,
  dice: <Icon><rect x="4" y="4" width="16" height="16" rx="3" />{dot(9, 9)}{dot(15, 15)}{dot(15, 9)}{dot(9, 15)}</Icon>,
  // A chain with a missing link
  gap: <Icon><path d="M9.5 14.5l-2 2a3.5 3.5 0 0 1-5-5l3-3a3.5 3.5 0 0 1 5 0M14.5 9.5l2-2a3.5 3.5 0 0 1 5 5l-3 3a3.5 3.5 0 0 1-5 0" /></Icon>,
  scroll: <Icon><path d="M7 4h12v13a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3v-1h10v1a3 3 0 0 0 3 3M7 4a2 2 0 0 0-2 2v10M10 8.5h6M10 12h6" /></Icon>,
  more: <Icon>{dot(5, 12, 1.8)}{dot(12, 12, 1.8)}{dot(19, 12, 1.8)}</Icon>,
  plus: <Icon><path d="M12 5v14M5 12h14" /></Icon>,
}

// ── The name over the hall, and the beam with a dragon at each end ──────────
/** count: how many are showing, or null while that isn't known; pick, gaps: () => void, or null (on a phone both are in the row's menu) */
export function Heading({ count, isCompact, pick, gaps }) {
  return (
    <div className="ml-top">
      <h1>My List</h1>
      <p aria-live="polite">{count != null && <><b>{count.toLocaleString()}</b> title{count === 1 ? '' : 's'}</>}</p>
      {!isCompact && <div className="ml-do">
        {gaps && <button type="button" className="ml-btn" onClick={gaps} aria-haspopup="dialog">{ICON.gap}Find gaps</button>}
        {pick && <button type="button" className="ml-btn is-main" onClick={pick} aria-haspopup="dialog">{ICON.dice}Pick for me</button>}
      </div>}
    </div>
  )
}

const Beast = () => <svg viewBox="-6 -37 68 51"><path d={DRAGON} /><circle cx="33" cy="-29" r="2" /></svg>
export const Roof = () => (
  <div className="ml-roof" aria-hidden="true">
    <svg width="0" height="0"><defs><linearGradient id="ml-oak" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#7d6846" /><stop offset="1" stopColor="#3a3026" /></linearGradient></defs></svg>
    <Beast /><Beast />
  </div>
)

// ── Statuses ────────────────────────────────────────────────────────────────
/** tabs: [{ key, rune, color, count }]; count is null until the list has loaded */
export function StatusTabs({ tabs, active, onChange }) {
  const ref = useRef(null)
  // The chosen one is never out of sight at the edge of a phone
  useEffect(() => {
    const bar = ref.current, on = bar?.querySelector('[aria-pressed="true"]')
    if (on) bar.scrollLeft = on.offsetLeft - (bar.clientWidth - on.offsetWidth) / 2
  }, [active])
  return (
    <div className="ml-tabs" role="group" aria-label="Filter by status" ref={ref}>
      {tabs.map(({ key, rune, color, count }) => (
        <button key={key} type="button" aria-pressed={key === active} onClick={() => onChange(key)} style={{ '--tc': color }}>
          <i aria-hidden="true">{rune}</i><span>{key}</span>
          {count != null && <small>{count}<span className="ml-sr">{count === 1 ? ' title' : ' titles'}</span></small>}
        </button>
      ))}
    </div>
  )
}

// ── A button with a menu under it ───────────────────────────────────────────
/**
 * items: 'rule', or { key, icon, label, note, count, checked, onClick }; one
 * with `checked` (true or false) is a choice. The arrows move, Escape and a
 * press outside close.
 */
function Menu({ className = '', label, items, children, ...rest }) {
  const [open, setOpen] = useState(false)
  const root = useRef(null), trigger = useRef(null)
  const choices = () => [...root.current.querySelectorAll('[role^="menuitem"]')]
  const close = () => { setOpen(false); trigger.current?.focus({ preventScroll: true }) }
  useEffect(() => {
    if (!open) return undefined
    const all = choices()
    ;(all.find(el => el.getAttribute('aria-checked') === 'true') || all[0])?.focus({ preventScroll: true })
    const outside = e => { if (!root.current?.contains(e.target)) setOpen(false) }
    document.addEventListener('pointerdown', outside)
    return () => document.removeEventListener('pointerdown', outside)
  }, [open])
  const onKeyDown = e => {
    if (!open) return
    if (e.key === 'Escape') { e.stopPropagation(); close(); return }
    if (e.key === 'Tab') { setOpen(false); return }
    const all = choices(), at = all.indexOf(document.activeElement)
    const to = { ArrowDown: (at + 1) % all.length, ArrowUp: (at - 1 + all.length) % all.length, Home: 0, End: all.length - 1 }[e.key]
    if (to === undefined) return
    e.preventDefault()
    all[to].focus()
  }
  return (
    <div className="ml-drop" ref={root} onKeyDown={onKeyDown}>
      <button type="button" className={`ml-btn ${className}`} ref={trigger} aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen(o => !o)} {...rest}>{children}</button>
      {open && (
        <div className="ml-menu" role="menu" aria-label={label}>
          {items.map((it, i) => (it === 'rule' ? <hr key={`rule${i}`} /> : (
            <button
              key={it.key} type="button" tabIndex={-1} role={it.checked === undefined ? 'menuitem' : 'menuitemradio'} aria-checked={it.checked}
              // Focus goes back first, so a window it opens returns there too
              onClick={() => { close(); it.onClick() }}
            >
              {ICON[it.icon]}<span>{it.label}{it.note && <small>{it.note}</small>}</span>{it.count != null && <b>{it.count}</b>}
            </button>
          )))}
        </div>
      )}
    </div>
  )
}

function Find({ value, onChange }) {
  const input = useRef(null)
  return (
    <div className="ml-find">
      {ICON.find}
      <input
        ref={input} type="search" aria-label="Filter your list by title" placeholder="Filter by title" value={value} onChange={e => onChange(e.target.value)}
        inputMode="search" enterKeyHint="search" autoComplete="off" autoCorrect="off" spellCheck="false"
      />
      {value && <button type="button" onClick={() => { onChange(''); input.current?.focus() }} aria-label="Clear filter">{ICON.close}</button>}
    </div>
  )
}

/**
 * find     { value, onChange }
 * sort     { by: the order in words, lit: changed from the usual, open, onOpen }
 * layout   ['list' | 'grid', set]
 * smart    { realm, entries, unit, activeId, onSelect(id | null), onNew } or null
 * pick, gaps   () => void, or null
 */
export function ControlBar({ isCompact, find, sort, layout: [view, setView], smart, pick, gaps }) {
  const { lists } = useSmartLists(smart?.realm, !!smart)
  const entries = smart?.entries
  const counts = useMemo(() => new Map(lists.map(l => [l.id, (entries || []).filter(e => matchesRules(e, l.rules)).length])), [lists, entries])
  const smartItems = smart ? [
    ...lists.map(l => ({
      key: l.id, icon: 'scroll', label: l.name, note: describeRules(l.rules, smart.unit), count: counts.get(l.id), checked: l.id === smart.activeId,
      onClick: () => smart.onSelect(l.id === smart.activeId ? null : l.id),
    })),
    { key: 'new', icon: 'plus', label: 'New smart list', note: lists.length ? null : 'A saved filter that keeps itself up to date', onClick: smart.onNew },
  ] : []
  const sortName = `Sort & filter${sort.lit ? ' (changed)' : ''}`
  return (
    <div className="ml-controls">
      <Find {...find} />
      {!isCompact && smart && <Menu className={smart.activeId ? 'is-lit' : ''} label="Smart lists" items={smartItems}>{ICON.scroll}Smart lists</Menu>}
      <button type="button" className={`ml-btn${sort.lit ? ' is-lit' : ''}`} onClick={sort.onOpen} aria-haspopup="dialog" aria-expanded={sort.open} aria-label={sortName} title="Sort & filter">
        {ICON.sort}{isCompact ? <em>{sort.by}</em> : <>Sort &amp; filter <em>{sort.by}</em></>}
      </button>
      <div className="ml-two" role="group" aria-label="Layout">
        <button type="button" aria-pressed={view !== 'grid'} onClick={() => setView('list')} aria-label="Show as a list" title="List">{ICON.list}</button>
        <button type="button" aria-pressed={view === 'grid'} onClick={() => setView('grid')} aria-label="Show as covers" title="Covers">{ICON.grid}</button>
      </div>
      {isCompact && (smart || pick || gaps) && (
        <Menu
          className={smart?.activeId ? 'is-lit' : ''} label="More" aria-label="More"
          items={[
            ...(pick ? [{ key: 'pick', icon: 'dice', label: 'Pick for me', note: 'Let the runes choose what’s next', onClick: pick }] : []),
            ...(gaps ? [{ key: 'gaps', icon: 'gap', label: 'Find gaps', note: 'Sequels and parts you’re missing', onClick: gaps }] : []),
            ...((pick || gaps) && smart ? ['rule'] : []), ...smartItems,
          ]}
        >{ICON.more}</Menu>
      )}
    </div>
  )
}

// ── What narrows the list besides the tab, each with a way out ──────────────
/** smart: { name, rules (in words), onEdit, onClear }, week: { label, onClear }, tag: { name, onClear }, offline */
export function Narrowed({ smart, lost, week, tag, offline }) {
  if (!smart && !lost && !week && !tag && !offline) return null
  return (
    <div className="ml-now">
      {smart && <div><span>Showing <b>{smart.name}</b>: {smart.rules}</span><button type="button" onClick={smart.onEdit}>Edit</button><button type="button" onClick={smart.onClear}>Clear</button></div>}
      {lost && <div role="alert"><span>Couldn’t load this smart list, so all of your list is here.</span><button type="button" onClick={lost.onRetry}>Try again</button><button type="button" onClick={lost.onClear}>Clear</button></div>}
      {week && <div><span>Showing <b>{week.label}</b></span><button type="button" onClick={week.onClear} aria-label={`Showing ${week.label}. Show every status`}>Show all</button></div>}
      {tag && <div><span>Tagged <b>#{tag.name}</b></span><button type="button" onClick={tag.onClear} aria-label={`Showing titles tagged ${tag.name}. Clear the tag filter`}>Clear</button></div>}
      {offline && <div role="status"><span>Offline copy. Changes will sync.</span></div>}
    </div>
  )
}
