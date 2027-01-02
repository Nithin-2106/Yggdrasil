// The realms' one search field, in the navbar (desktop) and on a phone's
// search screen. Focused, it opens a dropdown under the field (a phone's stays
// open):
//   empty      a few pages to jump to
//   typing     the three likeliest titles of this realm, every result (what
//              Enter does: the realm's own search), and matching pages (first,
//              when named)
// What was searched for is not remembered.
// The pages come from searchOptions.js, shared with the Ctrl K palette.
//
// Keyboard: the input keeps focus (combobox + listbox with
// aria-activedescendant). Up/Down move, Enter runs the highlighted option,
// Escape closes the dropdown (only the dropdown). Focus leaving the field closes it.
// Styles live in NavBar.css (.rn-search*, .rn-sdrop*).
import { useEffect, useId, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { REALM_META } from './featureTheme'
import { commandShortcutLabel } from '../utils/globalUi'
import { rankLikely } from '../utils/searchRank'
import { pageOptions, realmPagePath } from './searchOptions'

const SHOWS = 3
const PHONE_PAGES = ['/oracle', '/chronicle', '/legends', '/analytics']

const PATHS = {
  search: <><circle cx="10.5" cy="10.5" r="6.5" /><path d="M15.5 15.5 21 21" /></>,
  cross:  <path d="M6 6l12 12M18 6L6 18" />,
  arrow:  <path d="M5 12h14M13 6l6 6-6 6" />,
}
const NONE = []

function Glyph({ name, size = 16, strokeWidth = 1.8 }) {
  return (
    <svg className="rn-icon" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      {PATHS[name]}
    </svg>
  )
}

/**
 * Props:
 *   realmKey   a REALM_META key
 *   label      the field's accessible name ("Search anime")
 *   onSearch   q => runs the realm's own search
 *   find       q => { items }, the realm's finder (quick: its first page)
 *   mobile     the phone's version (larger, the dropdown fills the screen)
 *   inputRef   optional ref to the <input> (the search screen focuses it)
 */
export default function NavSearch({ realmKey, label, onSearch, find, mobile = false, inputRef }) {
  const id = useId()
  const navigate = useNavigate()
  const ownRef = useRef(null)
  const ref = inputRef || ownRef
  const listRef = useRef(null)
  const [query, setQuery] = useState('')
  const [focused, setFocused] = useState(false)
  const [dismissed, setDismissed] = useState(false)
  const [active, setActive] = useState(-1)
  const [found, setFound] = useState({ q: '', items: [] }) // the last search that ended; `failed` if it couldn't
  const meta = REALM_META[realmKey]
  const text = query.trim()
  const asked = text.length >= 2
  const searching = asked && found.q !== text
  // Titles of an earlier search go once the words start differently
  const start = s => s.slice(0, 2).toLowerCase()
  const items = asked && start(found.q) === start(text) ? found.items : NONE

  // This realm's titles, a moment after the last key. Until they come, the
  // ones already shown stay, so the list doesn't jump.
  useEffect(() => {
    if (!asked) return undefined
    let live = true
    // (the options move down for them: nothing stays highlighted by mistake)
    const show = f => { if (live) { setFound(f); setActive(-1) } }
    const timer = setTimeout(() => {
      find(text)
        .then(r => show({ q: text, items: rankLikely(text, r.items).slice(0, SHOWS).map(x => x.item) }))
        .catch(() => show({ q: text, items: [], failed: true }))
    }, 300)
    return () => { live = false; clearTimeout(timer) }
  }, [text, asked, find])

  // ── Options, in groups ───────────────────────────────────────────────────
  const groups = useMemo(() => {
    const out = []
    if (!text) {
      const archive = realmPagePath(realmKey, 'Archive')
      if (archive) {
        const only = mobile ? [archive, realmPagePath(realmKey, 'My List'), ...PHONE_PAGES] : [archive, '/oracle', '/chronicle']
        out.push({ key: 'pages', label: 'Go to', options: pageOptions('', navigate, { only }) })
      }
      return out
    }
    out.push({
      key: 'here', label: meta.sub, shows: true,
      options: [
        ...items.map(i => ({ key: `t-${i.key}`, kind: 'title', title: i.title, sub: [i.type, i.year].filter(Boolean).join(' · '), cover: i.thumb, rune: meta.rune, run: () => navigate(i.to) })),
        { key: 'all', kind: 'search', title: `All results for “${text}”`, run: () => onSearch(text) },
      ],
    })
    const pages = pageOptions(text, navigate, { limit: 4, here: realmKey, strict: true })
    // A page asked for by name comes first, where a phone's keyboard never hides it
    if (pages.length) out[pages[0].named ? 'unshift' : 'push']({ key: 'pages', label: 'Pages', options: pages })
    return out
  }, [text, mobile, realmKey, navigate, onSearch, items, meta])

  // Each option knows its place in the flat list the arrow keys walk
  const flat = useMemo(() => groups.flatMap(g => g.options), [groups])
  const indexOf = useMemo(() => new Map(flat.map((o, i) => [o, i])), [flat])
  const open = (focused || mobile) && !dismissed && flat.length > 0
  const idx = open ? Math.min(active, flat.length - 1) : -1
  const listId = `${id}-list`
  const optionId = i => `${id}-opt-${i}` // keep in step with the scroll effect below

  // The highlighted option stays in view
  useEffect(() => {
    if (idx < 0) return
    listRef.current?.querySelector(`#${CSS.escape(`${id}-opt-${idx}`)}`)?.scrollIntoView({ block: 'nearest' })
  }, [idx, id])

  const reopen = () => { setDismissed(false); setActive(-1) }
  const run = o => {
    setQuery('')
    setDismissed(true)
    setActive(-1)
    if (!mobile) ref.current?.blur()
    o.run()
  }

  const onKeyDown = e => {
    if (e.nativeEvent.isComposing) return
    const n = flat.length
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      if (!open) { if (n) { setDismissed(false); setActive(0) } return }
      setActive((idx + 1) % n)
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      if (!open) { if (n) { setDismissed(false); setActive(n - 1) } return }
      setActive(idx <= 0 ? n - 1 : idx - 1)
    } else if (e.key === 'Enter') {
      if (open && idx >= 0) { e.preventDefault(); run(flat[idx]) }
      else if (text) { e.preventDefault(); run({ run: () => onSearch(text) }) }
    } else if (e.key === 'Escape' && open && !mobile) {
      // Only the dropdown closes, not anything around it
      e.preventDefault()
      e.stopPropagation()
      setDismissed(true)
      setActive(-1)
    }
  }

  const shortcut = commandShortcutLabel()

  return (
    <div
      className={`rn-search${mobile ? ' is-mobile' : ''}${open ? ' is-open' : ''}`}
      // Focus leaving the field and its dropdown (Tab, a click elsewhere) closes it
      onBlur={e => { if (!e.currentTarget.contains(e.relatedTarget)) { setFocused(false); setActive(-1) } }}
    >
      <div className="rn-search-field">
        <span className="rn-search-glyph"><Glyph name="search" size={mobile ? 18 : 15} /></span>
        <input
          ref={ref}
          type="text"
          className="rn-search-input"
          data-nav-search={mobile ? undefined : ''}
          role="combobox"
          aria-label={label}
          aria-autocomplete="list"
          aria-expanded={open}
          aria-controls={open ? listId : undefined}
          aria-activedescendant={idx >= 0 ? optionId(idx) : undefined}
          aria-keyshortcuts={mobile ? undefined : 'Control+K Meta+K'}
          placeholder={mobile ? `Search ${meta.name} or a page…` : `Search ${meta.name}…`}
          autoComplete="off"
          autoCorrect="off"
          autoCapitalize="off"
          spellCheck="false"
          enterKeyHint="search"
          value={query}
          onChange={e => { setQuery(e.target.value); setFocused(true); setDismissed(false); setActive(-1) }}
          onFocus={() => { setFocused(true); reopen() }}
          // Clicking a field that already has focus brings the dropdown back
          onMouseDown={() => { if (focused && dismissed) reopen() }}
          onKeyDown={onKeyDown}
        />
        {query ? (
          <button
            type="button"
            className="rn-search-clear"
            aria-label="Clear search"
            tabIndex={-1}
            onMouseDown={e => e.preventDefault()}
            onClick={() => { setQuery(''); setActive(-1); setDismissed(false); ref.current?.focus() }}
          >
            <Glyph name="cross" size={mobile ? 14 : 12} strokeWidth={2} />
          </button>
        ) : !mobile && !focused && (
          <kbd className="rn-search-kbd" aria-hidden="true">{shortcut}</kbd>
        )}
      </div>

      {open && (
        <div
          className="rn-sdrop"
          // Clicks here keep focus in the input (no blur-close before the click)
          onMouseDown={e => e.preventDefault()}
        >
          <div ref={listRef} id={listId} role="listbox" aria-label={`${label}: suggestions`} className="rn-sdrop-list">
            {groups.map(g => (
              <div key={g.key} role="group" aria-labelledby={`${id}-${g.key}`} className="rn-sdrop-group">
                <div className="rn-sdrop-head" role="presentation">
                  <span id={`${id}-${g.key}`}>{g.label}</span>
                </div>
                {g.shows && asked && !items.length && (searching
                  ? Array.from({ length: SHOWS }, (_, i) => <div key={i} role="presentation" className="rn-sopt is-wait"><span className="rn-sopt-ico has-cover" /><span className="rn-sopt-text"><i /><i /></span></div>)
                  : <div role="presentation" className="rn-sdrop-none">{found.failed ? 'The search didn’t answer. Try again in a moment.' : 'No title by that name here.'}</div>)}
                {g.options.map(o => {
                  const i = indexOf.get(o)
                  return (
                    <div
                      key={o.key}
                      id={optionId(i)}
                      role="option"
                      aria-selected={i === idx}
                      className={`rn-sopt is-${o.kind}${i === idx ? ' is-active' : ''}`}
                      onMouseMove={() => { if (i !== idx) setActive(i) }}
                      onClick={() => run(o)}
                    >
                      <span className={`rn-sopt-ico${o.cover ? ' has-cover' : ''}`} aria-hidden="true">
                        {o.cover ? <img src={o.cover} alt="" loading="lazy" />
                          : o.kind === 'search' ? <Glyph name="search" size={15} />
                          : o.rune}
                      </span>
                      <span className="rn-sopt-text">
                        <span className="rn-sopt-title">{o.title}</span>
                        {o.sub && <span className="rn-sopt-sub">{o.sub}</span>}
                      </span>
                      <span className="rn-sopt-go" aria-hidden="true"><Glyph name="arrow" size={14} /></span>
                    </div>
                  )
                })}
              </div>
            ))}
          </div>
          {!mobile && (
            <div className="rn-sdrop-foot" aria-hidden="true">
              <span><kbd>↑</kbd><kbd>↓</kbd> move</span>
              <span><kbd>Enter</kbd> open</span>
              <span><kbd>Esc</kbd> close</span>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
