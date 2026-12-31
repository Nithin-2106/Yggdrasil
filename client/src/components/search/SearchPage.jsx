// Search, the same page in every realm: one field, the advanced choices
// behind a button, and everything that matches at once, the likeliest first.
//
// A realm passes only:
//   realm, name
//   look       its colours and ornaments: { C, glass, Emblem, Filigree }
//   source     its finder (anilistFinder.js, TmdbRealm/finder.js), with
//              quickTypes: [{ value, label }] for the row of types
//   useList()  its list, as useWorkList gives it, with STATUS_CONFIG
//   poster(item)   its cover's image props
//   recents    useRecentSearches(realm)
//   label      what the field is called: "Search anime"
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useIsCompact } from '../../hooks/useMediaQuery'
import { useGrowingList } from '../../hooks/useGrowingList'
import { usePageTitle } from '../../hooks/usePageTitle'
import { useAniListBusy } from '../../hooks/useAniListBusy'
import { paramsNow } from '../../utils/urlNow'
import { keepAdult, readAdult } from '../../utils/adultPref'
import { REALM_KEYS, REALM_META, themeVars } from '../featureTheme'
import PopSelect from '../PopSelect'
import { End } from '../info/Carving'
import { knot } from '../info/infoFormat'
import { Roof } from '../mylist/MyListControls'
import AdvancedPanel from './AdvancedPanel'
import SearchStart from './SearchStart'
import SearchTile from './SearchTile'
import { countFilters, NO_FILTERS, readSearch, searchHref, SORTS, withSearch } from './searchModel'
import { useSearch } from './useSearch'
import '../Features.css'
import '../archive/Archive.css'
import '../carved.css'
import '../mylist/MyList.css'
import '../info/InfoView.css'
import './Search.css'

const isOffline = () => typeof navigator !== 'undefined' && navigator.onLine === false
const VIEWS = { titles: ['Titles', 'ᚨ'], characters: ['Characters', 'ᛗ'], people: ['People', 'ᚢ'] }

const Icon = ({ children }) => <svg className="ml-i" viewBox="0 0 24 24" aria-hidden="true">{children}</svg>
const CROSS = <Icon><path d="M6 6l12 12M18 6L6 18" /></Icon>

function Portrait({ p }) {
  return (
    <li>
      <Link to={p.to}>
        <span className="ip-cover"><img src={p.image} alt="" loading="lazy" decoding="async" /></span>
        <b>{p.name}</b>
        {p.sub && <small>{p.sub}</small>}
      </Link>
    </li>
  )
}

export default function SearchPage({ realm, name, look, source, useList, poster, recents, label }) {
  const { C, Emblem } = look
  const [params, setParams] = useSearchParams()
  const view = useMemo(() => readSearch(params, source), [params, source])
  const { q } = view
  usePageTitle(q ? `Search: ${q} · ${name}` : `Search · ${name}`)
  const isCompact = useIsCompact()
  const busy = useAniListBusy()
  const list = useList(), { find, adding, ready } = list
  const statusOf = useCallback(item => find(item)?.status || null, [find])
  const [kept, setKept] = useState(readAdult)
  const adult = view.adult || kept
  const s = useSearch({ realm, source, view, adult, statusOf })
  const drawn = useGrowingList(s.items)
  // Kept, so typing in the field doesn't draw every card again
  const tile = item => <SearchTile key={item.key} item={item} list={list} poster={poster} Emblem={Emblem} />
  const cards = useMemo(() => drawn.map(tile), [drawn, find, adding, ready]) // eslint-disable-line react-hooks/exhaustive-deps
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
  const setAdult = choice => {
    if (choice !== 'only') { keepAdult(choice); setKept(choice) }
    change({ adult: choice === 'only' ? choice : '' })
  }

  const shownView = view.view && (view.view === 'titles' || s[view.view]?.length) ? view.view : s.opening
  const views = ['titles', 'characters', 'people'].filter(v => v === 'titles' || s[v].length)
  const titles = shownView === 'titles'
  const offline = isOffline()

  const count = v => (v === 'titles' ? `${s.items.length.toLocaleString()}${s.hasMore && s.items.length ? '+' : ''}` : s[v].length)
  const sortBy = <PopSelect label="Sort by" groups={[{ id: 'sort', options: SORTS }]} value={view.sort} onChange={sort => change({ sort })} display={SORTS.find(o => o.value === view.sort).label} className={view.sort ? 'is-set' : ''} />

  return (
    <div className="ip ml se" style={{ ...themeVars(C), '--ip-knot': knot(C.gold) }}>
      <div className="ml-top">
        <h1>Search</h1>
        <p>{q ? <>for <b>{q}</b></> : s.active ? 'by your choices' : source.site === 'AniList' ? 'Titles, characters and people' : 'Titles and people'}</p>
      </div>
      <Roof />
      <section className="ml-hall" aria-label="Search">
        <form className="se-bar" role="search" onSubmit={e => { e.preventDefault(); search(typed) }}>
          <div className="ml-find">
            <Icon><circle cx="10.500" cy="10.500" r="6.500" /><path d="M15.500 15.500L21 21" /></Icon>
            <input ref={field} type="search" value={typed} onChange={e => setTyped(e.target.value)} placeholder="Title or name" aria-label={label} enterKeyHint="search" autoComplete="off" spellCheck="false" />
            {typed && <button type="button" aria-label="Clear the search field" onClick={() => { setTyped(''); field.current?.focus() }}>{CROSS}</button>}
          </div>
          <button type="submit" className="ml-btn is-main">Search</button>
          <button type="button" className="ml-btn se-adv" aria-expanded={open} aria-controls="se-panel" onClick={() => setOpen(o => !o)}>
            <Icon><path d="M4 7h9M19 7h1M4 17h1M11 17h9" /><circle cx="16" cy="7" r="2.600" /><circle cx="8" cy="17" r="2.600" /></Icon>
            Advanced{chosen > 0 && <b aria-label={`${chosen} chosen`}>{chosen}</b>}
          </button>
        </form>
        {open && <AdvancedPanel view={view} source={source} change={change} clear={clear} chosen={chosen} adult={adult} setAdult={setAdult} />}

        {!s.active && recents.recent.length > 0 && (
          <div className="se-recent" role="group" aria-label="Your last searches">
            <h2>Last searches</h2>
            <ul>
              {recents.recent.map(r => (
                <li key={r}>
                  <button type="button" onClick={() => search(r)}>{r}</button>
                  <button type="button" aria-label={`Forget “${r}”`} onClick={() => recents.forget(r)}>{CROSS}</button>
                </li>
              ))}
            </ul>
            <button type="button" className="ip-link" onClick={recents.clear}>Clear all</button>
          </div>
        )}

        {s.active && (
          <>
            <div className="ml-tabs se-views" role="group" aria-label="Show">
              {views.map(v => (
                <button key={v} type="button" aria-pressed={v === shownView} onClick={() => change({ view: v === s.opening ? '' : v })} style={{ '--tc': C.gold }}>
                  <i aria-hidden="true">{VIEWS[v][1]}</i>{VIEWS[v][0]}{!s.loading && !s.failed && <small>{count(v)}</small>}
                </button>
              ))}
            </div>
            {titles && (
              <div className="se-found">
                {s.byWords && s.total > 0 && !s.loading ? (
                  <div className="se-types" role="group" aria-label="Type">
                    {source.quickTypes.filter(t => t.value === 'all' || t.value === view.type || s.counts[t.value] > 0).map(t => (
                      <button key={t.value} type="button" aria-pressed={view.type === t.value} onClick={() => change({ type: t.value })}>{t.label}<small>{s.counts[t.value]}</small></button>
                    ))}
                  </div>
                ) : <span />}
                {sortBy}
              </div>
            )}
            <p className="ip-sr" role="status">{s.loading ? 'Searching…' : s.failed ? '' : `${s.items.length} ${s.items.length === 1 ? 'title' : 'titles'}`}</p>
            {source.site === 'AniList' && busy && s.loading && <p className="se-lost" role="status">AniList is busy, retrying…</p>}

            {titles && (s.loading || drawn.length > 0) && (
              <div className="se-grid" aria-busy={s.loading}>
                {s.loading
                  ? Array.from({ length: isCompact ? 12 : 18 }, (_, i) => <div key={i} className="ar-skel" aria-hidden="true"><i /><b /><s /></div>)
                  : cards}
              </div>
            )}
            {!titles && <ul className="se-faces">{s[shownView].map(p => <Portrait key={p.id} p={p} />)}</ul>}

            {s.failed && (
              <div className="se-none" role="alert">
                <Emblem size={40} color={C.red} strokeWidth={1} />
                <p>{offline ? 'You’re offline. Connect to search.' : `${source.site} could not be reached. The search did not go through.`}</p>
                <button type="button" className="ml-btn" onClick={s.retry}>Try again</button>
              </div>
            )}

            {titles && !s.loading && !s.failed && s.items.length === 0 && (
              <div className="se-none">
                <Emblem size={40} color={C.gold} strokeWidth={1} />
                <p>{q && s.total > 0 ? `${s.total} ${s.total === 1 ? 'title matches' : 'titles match'} “${q}”, but none fit your choices.` : q ? `Nothing in ${name} matches “${q}”.` : 'Nothing fits these choices.'}</p>
                {chosen > 0 && <button type="button" className="ml-btn" onClick={clear}>Clear the choices</button>}
                {q && !s.total && REALM_KEYS.includes(realm) && (
                  <p>Try it in {REALM_KEYS.filter(r => r !== realm).map(r => <Link key={r} className="ip-link" to={searchHref(r, q)}>{REALM_META[r].name}</Link>)}</p>
                )}
              </div>
            )}

            {titles && !s.loading && !s.failed && (s.unchecked > 0 || s.hasMore) && (
              <div className="se-more">
                {s.unchecked > 0 && (
                  <>
                    <p role="status">{`${s.unchecked} series ${s.unchecked === 1 ? 'isn’t' : 'aren’t'} checked for this yet.`}</p>
                    <button type="button" className="ml-btn" onClick={s.checkRest} disabled={s.asking}>{s.asking ? 'Checking…' : 'Check more'}</button>
                  </>
                )}
                {s.hasMore && (
                  <>
                    {s.more === 'error' ? <p role="alert">{`Couldn’t load more titles from ${source.site}.`}</p> : <p>Showing <b>{s.items.length.toLocaleString()}</b></p>}
                    <button type="button" className="ml-btn" onClick={s.showMore} aria-disabled={s.more === 'loading'}>{s.more === 'loading' ? 'Loading…' : s.more === 'error' ? 'Try again' : 'Look further'}</button>
                  </>
                )}
              </div>
            )}
          </>
        )}
      </section>
      {!s.active && <SearchStart realm={realm} look={look} source={source} tile={tile} />}
      <End look={look} />
    </div>
  )
}
