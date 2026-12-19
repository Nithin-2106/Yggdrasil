// Ctrl+K (⌘K) from anywhere: jump to any page, find any title in your three
// lists, search a realm, or ask for a pick.
import { useEffect, useId, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useLocation, useNavigate } from 'react-router-dom'
import axios from 'axios'
import { useAuth } from '../context/AuthContext'
import { themeVars, WORLD_THEME, REALM_META, entryHref } from './featureTheme'
import { useFeatureDialog } from './useFeatureDialog'
import { openPickForMe, commandShortcutLabel } from '../utils/globalUi'
import { I } from './FeatureIcons'
import { matchScore, MATCH_MIN } from '../utils/searchRank'
import { entryTitles } from '../utils/entryTitles'
import './Features.css'

const PAGES = [
  { label: 'Yggdrasil', hint: 'The World Tree', to: '/', rune: 'ᛃ', words: 'home landing tree realms' },
  ...['anime', 'manga', 'drama'].flatMap(r => {
    const m = REALM_META[r]
    return [
      { label: `${m.name} Dashboard`, hint: m.sub, to: m.path, rune: m.rune, words: `${m.sub} home` },
      { label: `${m.name} Browse`, hint: `Browse ${m.sub.toLowerCase()}`, to: `${m.path}?page=Browse`, rune: m.rune, words: `${m.sub} browse discover top popular airing` },
      { label: `${m.name} My List`, hint: `Your ${m.sub.toLowerCase()}`, to: `${m.path}?page=My%20List`, rune: m.rune, words: `${m.sub} list mine library` },
      { label: `${m.name} Rankings`, hint: `Top rated and most popular ${m.sub.toLowerCase()}`, to: `${m.path}?page=Rankings`, rune: m.rune, words: `${m.sub} rankings top best rated popular chart` },
      { label: `${m.name} Compare`, hint: `${m.sub} side by side`, to: `${m.path}?page=Compare`, rune: m.rune, words: `${m.sub} compare versus vs side by side` },
    ]
  }),
  { label: 'For You', hint: 'Recommendations from your ratings', to: '/for-you', rune: 'ᚷ', words: 'recommendations suggest discover' },
  { label: 'History', hint: 'Everything you watched and read', to: '/history', rune: 'ᛞ', words: 'log activity timeline streak calendar' },
  { label: 'Analytics', hint: 'Stats and charts', to: '/analytics', rune: 'ᚨ', words: 'stats charts numbers tags' },
  { label: 'Your taste', hint: 'What you love, from your scores', to: '/taste', rune: 'ᚷ', words: 'taste profile favourite favorite creators studios directors authors crowd sweet spot blind spots' },
  { label: 'Year in Review', hint: 'Your saga of the year', to: '/review', rune: 'ᛃ', words: 'year review recap wrapped' },
  { label: 'Account settings', hint: 'Password, email, backup', to: '/account', rune: 'ᚱ', words: 'settings password email export import backup delete' },
  { label: 'Profile', hint: 'Your legend', to: '/profile', rune: 'ᛗ', words: 'profile sign in sign out' },
]

const norm = s => String(s || '').normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
function score(text, q) {
  const t = norm(text)
  if (!q) return 1
  if (t === q) return 5
  if (t.startsWith(q)) return 4
  if (t.split(/[\s:._-]+/).some(w => w.startsWith(q))) return 3
  if (t.includes(q)) return 2
  // every word of the query appears somewhere
  const words = q.split(/\s+/).filter(Boolean)
  return words.length > 1 && words.every(w => t.includes(w)) ? 1 : 0
}

let listCache = null
let listAt = 0
function loadLists() {
  if (listCache && Date.now() - listAt < 60000) return listCache
  listAt = Date.now()
  listCache = Promise.all(['anime', 'manga', 'drama'].map(r =>
    axios.get(`/api/media/${r}`).then(res => (Array.isArray(res.data) ? res.data : []).map(e => ({ ...e, _realm: r }))).catch(() => []),
  )).then(parts => parts.flat())
  return listCache
}
if (typeof window !== 'undefined') {
  const forget = () => { listCache = null }
  for (const ev of ['ygg:list-changed', 'ygg:saved', 'ygg:account-changed']) window.addEventListener(ev, forget)
}

export default function CommandBar() {
  const [open, setOpen] = useState(false)

  useEffect(() => {
    const onKey = e => {
      if ((e.ctrlKey || e.metaKey) && !e.altKey && String(e.key || '').toLowerCase() === 'k') {
        e.preventDefault()
        setOpen(o => !o)
      }
    }
    const onOpen = () => setOpen(true)
    window.addEventListener('keydown', onKey)
    window.addEventListener('ygg:command', onOpen)
    return () => { window.removeEventListener('keydown', onKey); window.removeEventListener('ygg:command', onOpen) }
  }, [])

  return open ? <Palette onClose={() => setOpen(false)} /> : null
}

function Palette({ onClose }) {
  const id = useId()
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const { user } = useAuth()
  const ref = useFeatureDialog(true, onClose)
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

  const realmHere = ['anime', 'manga', 'drama'].find(r => pathname.startsWith(REALM_META[r].path))
  const accent = realmHere ? REALM_META[realmHere].accent : WORLD_THEME.primary

  const options = useMemo(() => {
    const query = norm(q).trim()
    const out = []
    if (query && user) {
      // Same matcher as My List and the realm searches: accents, punctuation,
      // word order, initials and small typos forgiven, every stored title
      const hits = titles
        .map(e => ({ e, s: matchScore(q, entryTitles(e)) }))
        .filter(x => x.s >= MATCH_MIN)
        .sort((a, b) => b.s - a.s || String(a.e.title).localeCompare(String(b.e.title)))
        .slice(0, 8)
      if (hits.length) out.push({ section: 'Your lists' })
      for (const { e } of hits) {
        const m = REALM_META[e._realm]
        const href = entryHref(e._realm, e) || `${m.path}?page=My%20List`
        const prog = e.episodes?.current ?? e.chapters?.current
        const total = e.episodes?.total ?? e.chapters?.total
        out.push({
          key: `t-${e._realm}-${e._id}`,
          title: e.title,
          sub: `${m.name} · ${e.status}${prog ? ` · ${m.short} ${prog}${total ? `/${total}` : ''}` : ''}`,
          cover: e.coverImage,
          tag: m.sub,
          run: () => navigate(href),
        })
      }
    }
    if (query) {
      out.push({ section: 'Search the realms' })
      const order = realmHere ? [realmHere, ...['anime', 'manga', 'drama'].filter(r => r !== realmHere)] : ['anime', 'manga', 'drama']
      for (const r of order) {
        const m = REALM_META[r]
        out.push({
          key: `s-${r}`,
          title: `Search ${m.name} for “${q.trim()}”`,
          sub: `${m.sub} on ${r === 'drama' ? 'TMDB' : 'AniList'}`,
          rune: m.rune,
          icon: I.search,
          run: () => navigate(`${m.path}?page=Search&q=${encodeURIComponent(q.trim())}`),
        })
      }
    }
    const pages = PAGES
      .map(p => ({ p, s: Math.max(score(p.label, query), score(p.words, query) ? 1 : 0) }))
      .filter(x => x.s > 0)
      .sort((a, b) => (query ? b.s - a.s : 0))
      .slice(0, query ? 6 : 20)
    const actions = [
      { key: 'a-pick', title: 'Pick something for me', sub: 'A random title from your plans, with filters', icon: I.dice, words: 'random pick choose decide tonight', run: () => openPickForMe({ realm: realmHere }) },
    ].filter(a => !query || score(a.title, query) || score(a.words, query))
    if (actions.length && user) {
      out.push({ section: 'Actions' })
      out.push(...actions)
    }
    if (pages.length) {
      out.push({ section: 'Go to' })
      for (const { p } of pages) out.push({ key: `p-${p.to}`, title: p.label, sub: p.hint, rune: p.rune, run: () => navigate(p.to) })
    }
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
    else if (e.key === 'Enter' && current) { e.preventDefault(); runOpt(current) }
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
