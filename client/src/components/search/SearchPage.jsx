// Search, the same page in every realm: one field, the advanced choices
// behind a button, and everything that matches at once, the likeliest first.
//
// A realm passes only:
//   realm, name, C, glass, ornaments   as the Archive's page takes them
//   source     its finder (anilistFinder.js, TmdbRealm/finder.js), with
//              quickTypes: [{ value, label, color }] for the row of types
//   Card       its title card (the Archive's)
//   useStatusOf()  → item => your list's status for it, or null
//   recents    useRecentSearches(realm)
//   adult      { on, set } where a realm offers 18+ titles
//   label      what the field is called: "Search anime"
import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useIsCompact } from '../../hooks/useMediaQuery'
import { useGrowingList } from '../../hooks/useGrowingList'
import { usePageTitle } from '../../hooks/usePageTitle'
import { useAniListBusy } from '../../hooks/useAniListBusy'
import { paramsNow } from '../../utils/urlNow'
import { REALM_KEYS, REALM_META, themeVars } from '../featureTheme'
import PopSelect from '../PopSelect'
import AdvancedPanel from './AdvancedPanel'
import SearchStart from './SearchStart'
import { countFilters, NO_FILTERS, readSearch, searchHref, SORTS, withSearch } from './searchModel'
import { useSearch } from './useSearch'
import '../Features.css'
import '../archive/Archive.css'
import '../carved.css'
import './Search.css'

const isOffline = () => typeof navigator !== 'undefined' && navigator.onLine === false
const VIEWS = { titles: 'Titles', characters: 'Characters', people: 'People' }

const Glass = () => <svg className="yf-i" viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.500" cy="10.500" r="6.500" /><path d="M15.500 15.500L21 21" /></svg>
const Sliders = () => <svg className="yf-i" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h9M19 7h1M4 17h1M11 17h9" /><circle cx="16" cy="7" r="2.600" /><circle cx="8" cy="17" r="2.600" /></svg>

function Portrait({ p }) {
  return (
    <Link to={p.to} className="se-face">
      <span><img src={p.image} alt="" loading="lazy" decoding="async" /></span>
      <b>{p.name}</b>
      {p.sub && <small>{p.sub}</small>}
    </Link>
  )
}

export default function SearchPage({ realm, name, C, glass, source, Card, ornaments, useStatusOf, recents, adult, label }) {
  const { Emblem, RuneStone, KnotRule, Filigree } = ornaments
  const [params, setParams] = useSearchParams()
  const view = useMemo(() => readSearch(params, source), [params, source])
  const { q } = view
  usePageTitle(q ? `Search: ${q} · ${name}` : `Search · ${name}`)
  const isCompact = useIsCompact()
  const busy = useAniListBusy()
  const statusOf = useStatusOf()
  const s = useSearch({ realm, source, view, adult: !!adult?.on, statusOf })
  const drawn = useGrowingList(s.items)
  // Kept, so typing in the field doesn't draw every card again
  const cards = useMemo(() => drawn.map(item => <Card key={item.key} item={item} isCompact={isCompact} />), [drawn, Card, isCompact])
  const chosen = countFilters(view)
  const [open, setOpen] = useState(chosen > 0)
  const [typed, setTyped] = useState(q)
  // The field follows the address (Back, or a search from the bar above)
  const [seen, setSeen] = useState(q)
  if (seen !== q) { setSeen(q); setTyped(q) }
  const field = useRef(null)

  const { remember } = recents
  useEffect(() => { if (q) remember(q) }, [q, remember])

  // Choices replace the history entry, so Back leaves the page; new words add one
  const change = (patch, options = { replace: true }) => setParams(prev => {
    const next = withSearch(paramsNow(prev), patch)
    return withSearch(next, readSearch(next, source))
  }, options)
  const search = said => {
    const text = said.trim()
    setTyped(text)
    if (text !== q) change({ q: text, view: '' }, {})
    else if (s.failed) s.retry()
    if (isCompact) field.current?.blur()
  }
  const clear = () => change(NO_FILTERS)

  const shownView = view.view && (view.view === 'titles' || s[view.view]?.length) ? view.view : s.opening
  const views = ['titles', 'characters', 'people'].filter(v => v === 'titles' || s[v].length)
  const titles = shownView === 'titles'
  const offline = isOffline()

  return (
    <div className="yf ar se" style={{ ...themeVars(C), '--ar-veil': C.veil }}>
      <section className="cv-board se-board" aria-label="Search">
        <form className="se-bar" role="search" onSubmit={e => { e.preventDefault(); search(typed) }}>
          <div className="se-field">
            <Glass />
            <input ref={field} type="search" value={typed} onChange={e => setTyped(e.target.value)} placeholder="Title or name" aria-label={label} enterKeyHint="search" autoComplete="off" spellCheck="false" />
            {typed && <button type="button" className="se-wipe" aria-label="Clear the search field" onClick={() => { setTyped(''); field.current?.focus() }}><svg className="yf-i" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg></button>}
          </div>
          <button type="submit" className="cv-btn is-main">Search</button>
          <button type="button" className="cv-btn se-adv" aria-expanded={open} aria-controls="se-panel" onClick={() => setOpen(o => !o)}>
            <Sliders /><span>Advanced search</span>{chosen > 0 && <b aria-label={`${chosen} chosen`}>{chosen}</b>}
          </button>
        </form>
        {open && <AdvancedPanel view={view} source={source} change={change} clear={clear} chosen={chosen} adult={adult} />}
      </section>

      {!s.active && <SearchStart realm={realm} C={C} glass={glass} source={source} Card={Card} RuneStone={RuneStone} recents={recents} onPick={search} isCompact={isCompact} />}

      {s.active && (
        <>
          <div className="se-head">
            <div className="se-views" role="group" aria-label="Show">
              {views.map(v => (
                <button key={v} type="button" aria-pressed={v === shownView} onClick={() => change({ view: v === s.opening ? '' : v })}>
                  {VIEWS[v]} {!s.loading && !s.failed && <b>{v === 'titles' ? `${s.items.length.toLocaleString()}${s.hasMore && s.items.length ? '+' : ''}` : s[v].length}</b>}
                </button>
              ))}
            </div>
            {titles && <PopSelect label="Sort by" groups={[{ id: 'sort', options: SORTS }]} value={view.sort} onChange={sort => change({ sort })} display={SORTS.find(o => o.value === view.sort).label} className={view.sort ? 'is-set' : ''} />}
          </div>
          <KnotRule color={C.gold} style={{ margin: '0 0 18px' }} />

          {titles && s.byWords && s.total > 0 && !s.loading && (
            <div className="se-types" role="group" aria-label="Type">
              {source.quickTypes.map(t => (
                <button key={t.value} type="button" style={{ '--tc': t.color }} aria-pressed={view.type === t.value} onClick={() => change({ type: t.value })}>{t.label} <b>{s.counts[t.value]}</b></button>
              ))}
            </div>
          )}
          <p className="ar-sr" role="status">{s.loading ? 'Searching…' : s.failed ? '' : `${s.items.length} ${s.items.length === 1 ? 'title' : 'titles'}`}</p>
          {source.site === 'AniList' && busy && s.loading && <p className="se-busy" role="status">AniList is busy, retrying…</p>}

          {titles && (s.loading || drawn.length > 0) && (
            <div className="ar-grid" aria-busy={s.loading}>
              {s.loading
                ? Array.from({ length: isCompact ? 12 : 18 }, (_, i) => <div key={i} className="ar-skel" aria-hidden="true"><i /><b /><s /></div>)
                : cards}
            </div>
          )}
          {!titles && <div className="se-faces">{s[shownView].map(p => <Portrait key={p.id} p={p} />)}</div>}

          {s.failed && (
            <div className="ar-note is-error" role="alert">
              <RuneStone rune="ᚾ" color={C.red} size={40} />
              <p>{offline ? 'You’re offline. Connect to search.' : `${source.site} could not be reached. The search did not go through.`}</p>
              <button type="button" className="yf-btn" onClick={s.retry}>Retry</button>
            </div>
          )}

          {titles && !s.loading && !s.failed && s.items.length === 0 && (
            <div className="ar-note">
              <Filigree color={C.gold} size={12} opacity={0.45} />
              <Emblem size={44} color={C.gold} strokeWidth={1} style={{ opacity: 0.6 }} />
              <p>{q && s.total > 0 ? `${s.total} ${s.total === 1 ? 'title matches' : 'titles match'} “${q}”, but none fit your choices.` : q ? `Nothing in ${name} matches “${q}”.` : 'Nothing fits these choices.'}</p>
              {chosen > 0 && <button type="button" className="yf-btn" onClick={clear}>Clear the choices</button>}
              {q && !s.total && (
                <p className="se-elsewhere">Try it in {REALM_KEYS.filter(r => r !== realm).map(r => <Link key={r} to={searchHref(r, q)}>{REALM_META[r].name}</Link>)}</p>
              )}
            </div>
          )}

          {titles && !s.loading && !s.failed && s.unchecked > 0 && (
            <div className="ar-end">
              <p role="status">{`${s.unchecked} series ${s.unchecked === 1 ? 'isn’t' : 'aren’t'} checked for this yet.`}</p>
              <button type="button" className="ar-more" onClick={s.checkRest} disabled={s.asking}>{s.asking ? 'Checking…' : 'Check more'}</button>
            </div>
          )}

          {titles && !s.loading && !s.failed && s.hasMore && (
            <div className="ar-end">
              {s.more === 'error' && <p role="alert">{`Couldn’t load more titles from ${source.site}.`}</p>}
              <button type="button" className="ar-more" onClick={s.showMore} aria-disabled={s.more === 'loading'}>
                <span className={s.more === 'loading' ? 'ar-spin' : undefined}><Emblem size={15} color="currentColor" strokeWidth={1.8} /></span>
                {s.more === 'loading' ? 'Loading…' : s.more === 'error' ? 'Retry' : 'Look further'}
              </button>
            </div>
          )}
        </>
      )}
    </div>
  )
}
