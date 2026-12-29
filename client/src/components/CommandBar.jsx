// Ctrl+K (⌘K) from anywhere: jump to any page, find any title in your
// lists, search a realm, or ask for a pick.
//
// On a realm page at desktop width the navbar has the same search as a field
// (NavSearch.jsx, marked data-nav-search): there Ctrl K focuses that field
// instead of opening this palette. Everywhere else (pages outside the
// realms, phones where the field is tucked into the menu, or while a dialog
// is open) it opens the palette. So does the search button of the pages
// outside the realms (NavBar.jsx).
import { useEffect, useId, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { themeVars, WORLD_THEME, REALM_META } from './featureTheme'
import { useFeatureDialog } from './useFeatureDialog'
import { useKeyboardRoom } from '../hooks/useKeyboardRoom'
import { openPickForMe, commandShortcutLabel } from '../utils/globalUi'
import { I } from './FeatureIcons'
import { loadLists, listOptions, realmSearchOptions, realmOrder, pageOptions, realmOfPath, norm, score } from './searchOptions'
import './Features.css'

const isCtrlK = e => (e.ctrlKey || e.metaKey) && !e.altKey && String(e.key || '').toLowerCase() === 'k'

/** The navbar's search field, when it is on screen and nothing modal is open. */
function visibleNavSearch() {
  if (document.querySelector('[aria-modal="true"]')) return null
  return [...document.querySelectorAll('input[data-nav-search]')]
    .find(el => !el.disabled && el.getClientRects().length > 0 && !el.closest('[inert], [aria-hidden="true"]')) || null
}

export default function CommandBar() {
  const [open, setOpen] = useState(false)
  const openRef = useRef(false)
  useEffect(() => { openRef.current = open }, [open])

  useEffect(() => {
    const onKey = e => {
      if (!isCtrlK(e)) return
      e.preventDefault()
      const field = openRef.current ? null : visibleNavSearch()
      if (field) { field.focus(); field.select() }
      else setOpen(o => !o)
    }
    const onAsk = () => setOpen(true)
    window.addEventListener('keydown', onKey)
    window.addEventListener('ygg:command', onAsk)
    return () => { window.removeEventListener('keydown', onKey); window.removeEventListener('ygg:command', onAsk) }
  }, [])

  return open ? <Palette onClose={() => setOpen(false)} /> : null
}

function Palette({ onClose }) {
  const id = useId()
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const { user } = useAuth()
  const ref = useFeatureDialog(true, onClose)
  useKeyboardRoom()
  const listRef = useRef(null)
  const [q, setQ] = useState('')
  const [titles, setTitles] = useState([])
  const [active, setActive] = useState(0)

  useEffect(() => {
    if (!user) return undefined
    let live = true
    loadLists().then(l => { if (live) setTitles(l) })
    return () => { live = false }
  }, [user])

  const realmHere = realmOfPath(pathname)
  const accent = realmHere ? REALM_META[realmHere].accent : WORLD_THEME.primary

  const options = useMemo(() => {
    const query = norm(q).trim()
    const out = []
    const hits = user ? listOptions(q, titles, navigate) : []
    if (hits.length) out.push({ section: 'Your lists' }, ...hits.map(o => ({ ...o, icon: null })))
    const searches = realmSearchOptions(q, realmOrder(realmHere), navigate)
    if (searches.length) out.push({ section: 'Search the realms' }, ...searches.map(o => ({ ...o, icon: I.search })))
    const actions = [
      { key: 'a-pick', title: 'Pick something for me', sub: 'A random title from your lists, with filters', icon: I.dice, words: 'random pick choose decide tonight', run: () => openPickForMe({ realm: realmHere }) },
    ].filter(a => !query || score(a.title, query) || score(a.words, query))
    if (actions.length && user) out.push({ section: 'Actions' }, ...actions)
    const pages = pageOptions(q, navigate, { limit: query ? 6 : 20, here: realmHere })
    // A page asked for by name comes first, where a phone's keyboard never hides it
    if (pages.length) out[pages[0].named ? 'unshift' : 'push']({ section: 'Go to' }, ...pages)
    return out
  }, [q, titles, user, navigate, realmHere])

  const selectable = options.filter(o => !o.section)
  const current = selectable[Math.min(active, selectable.length - 1)]
  useEffect(() => {
    const el = current && listRef.current?.querySelector(`[data-key="${CSS.escape(current.key)}"]`)
    el?.scrollIntoView({ block: 'nearest' })
  }, [current])

  const runOpt = o => { onClose(); setTimeout(() => o.run(), 0) }
  const onKeyDown = e => {
    if (e.key === 'ArrowDown') { e.preventDefault(); setActive(a => (a + 1) % Math.max(1, selectable.length)) }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setActive(a => (a - 1 + selectable.length) % Math.max(1, selectable.length)) }
    else if (e.key === 'Enter' && current && !e.nativeEvent.isComposing) { e.preventDefault(); runOpt(current) }
  }

  return createPortal(
    <div className="yf yf-overlay yf-cmd-overlay" style={themeVars({ ...WORLD_THEME, primary: accent, primarySoft: `color-mix(in srgb, ${accent} 14%, transparent)` })} onMouseDown={e => { if (e.target === e.currentTarget) onClose() }}>
      <div className="yf-cmd" role="dialog" aria-modal="true" aria-label="Command bar" ref={ref}>
        <div className="yf-cmd-in">
          {I.search}
          <input
            data-autofocus
            role="combobox"
            aria-expanded="true"
            aria-controls={`${id}-list`}
            aria-activedescendant={current ? `${id}-${current.key}` : undefined}
            aria-autocomplete="list"
            placeholder={user ? 'Search your lists, pages, or a realm…' : 'Go to a page or search a realm…'}
            value={q}
            onChange={e => { setQ(e.target.value); setActive(0) }}
            onKeyDown={onKeyDown}
            autoComplete="off"
            spellCheck="false"
          />
          <span className="yf-kbd">Esc</span>
        </div>
        <div className="yf-cmd-list" role="listbox" id={`${id}-list`} ref={listRef} aria-label="Results">
          {selectable.length === 0 && <div className="yf-cmd-empty">Nothing matches “{q}”.</div>}
          {options.map((o, i) => o.section
            ? <div key={`sec-${o.section}-${i}`} className="yf-cmd-sec" role="presentation">{o.section}</div>
            : (
              <div
                key={o.key}
                id={`${id}-${o.key}`}
                data-key={o.key}
                role="option"
                aria-selected={current?.key === o.key}
                className="yf-cmd-opt"
                onMouseMove={() => { const idx = selectable.indexOf(o); if (idx !== active) setActive(idx) }}
                onClick={() => runOpt(o)}
              >
                <span className="yf-cmd-ico" aria-hidden="true">{o.cover ? <img src={o.cover} alt="" loading="lazy" /> : (o.icon || o.rune)}</span>
                <span className="yf-cmd-txt"><b>{o.title}</b>{o.sub && <span>{o.sub}</span>}</span>
                {o.tag ? <span className="yf-cmd-tag">{o.tag}</span> : <span aria-hidden="true">{I.arrow}</span>}
              </div>
            ))}
        </div>
        <div className="yf-cmd-foot" aria-hidden="true">
          <span><span className="yf-kbd">↑</span><span className="yf-kbd">↓</span> move</span>
          <span><span className="yf-kbd">Enter</span> open</span>
          <span><span className="yf-kbd">{commandShortcutLabel()}</span> toggle</span>
        </div>
      </div>
    </div>,
    document.body,
  )
}
