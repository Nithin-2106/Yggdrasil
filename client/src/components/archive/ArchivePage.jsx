// The Archive: every title of a realm, in six tabs (airing, trending,
// popular, top rated, recent, upcoming) with Type, Genre and Year filters.
//
// This one page serves every realm, so their layout can't
// differ. A realm passes only:
//   realm, name   'anime', "Alfheim"
//   C             its palette
//   source        where its titles come from (loadPage, typeGroups, genresFor)
//   Card          its card: ArchiveCard with the realm's colours and list
//   ornaments     { Emblem, RuneStone, KnotRule, Filigree }
//
// The view lives in the URL (?tab=&type=&genre=&year=), so Back, reloads and
// shared links restore it. More titles load only when "Show more" is pressed.
import { useEffect, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { paramsNow } from '../../utils/urlNow'
import { useIsCompact } from '../../hooks/useMediaQuery'
import { usePageTitle } from '../../hooks/usePageTitle'
import { useAniListBusy } from '../../hooks/useAniListBusy'
import { themeVars } from '../featureTheme'
import PopSelect from '../PopSelect'
import { TABS, readView, withView, yearGroups } from './archiveModel'
import { useArchive } from './useArchive'
import '../Features.css'
import './Archive.css'

const isOffline = () => typeof navigator !== 'undefined' && navigator.onLine === false

function BackToTop({ onTop }) {
  const [shown, setShown] = useState(false)
  useEffect(() => {
    let frame = 0
    const check = () => { frame = 0; setShown(window.scrollY > Math.max(1200, window.innerHeight * 1.5)) }
    const onScroll = () => { if (!frame) frame = requestAnimationFrame(check) }
    window.addEventListener('scroll', onScroll, { passive: true })
    onScroll()
    return () => { window.removeEventListener('scroll', onScroll); cancelAnimationFrame(frame) }
  }, [])
  return (
    <button type="button" className={`ar-top${shown ? ' is-shown' : ''}`} onClick={onTop} aria-label="Back to top" title="Back to top" tabIndex={shown ? 0 : -1} aria-hidden={!shown}>
      <svg className="yf-i" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 19V5M6 11l6-6 6 6" /></svg>
    </button>
  )
}

export default function ArchivePage({ realm, name, C, source, Card, ornaments }) {
  usePageTitle(`Archive · ${name}`)
  const { Emblem, RuneStone, KnotRule, Filigree } = ornaments
  const isCompact = useIsCompact()
  const busy = useAniListBusy()
  const [params, setParams] = useSearchParams()
  const view = readView(params, source)
  const { items, status, more, done, showMore, retry, gridRef, announce } = useArchive(realm, source, view)
  const tabsRef = useRef(null)

  // Filter changes replace the history entry, so Back leaves the page. A
  // choice the new view doesn't have (Romance among series) goes with it.
  const change = patch => setParams(prev => {
    const now = paramsNow(prev)
    return withView(now, readView(withView(now, patch), source))
  }, { replace: true })
  const filtered = view.type !== 'all' || !!view.genre || !!view.year
  const clear = () => change({ type: 'all', genre: '', year: '' })

  const active = TABS.find(t => t.key === view.tab)
  const typeOption = source.typeGroups.flatMap(g => g.options).find(o => o.value === view.type)
  const genreGroups = [{ id: 'genre', options: [{ value: '', label: 'All genres' }, ...source.genresFor(view.type)] }]
  const loading = status === 'loading'

  const backToTop = () => {
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    window.scrollTo({ top: 0, behavior: reduced ? 'instant' : 'smooth' })
    // Keyboard users land on the tabs, not wherever focus was
    tabsRef.current?.querySelector('[aria-pressed="true"]')?.focus({ preventScroll: true })
  }

  return (
    <div className="yf ar" style={{ ...themeVars(C), '--ar-veil': C.veil }}>
      <div className="ar-tabs" role="group" aria-label="Show" ref={tabsRef}>
        {TABS.map(t => (
          <button key={t.key} type="button" className="ar-tab" aria-pressed={t.key === view.tab} aria-label={t.label} onClick={() => change({ tab: t.key })}>
            <span className="ar-tab-rune"><RuneStone rune={t.rune} color={t.key === view.tab ? C.gold : C.textMuted} size={isCompact ? 22 : 24} /></span>
            <span className="ar-long">{t.label}</span>
            <span className="ar-short">{t.short}</span>
          </button>
        ))}
      </div>

      <div className="ar-filters" role="group" aria-label="Filters">
        <PopSelect label="Type" groups={source.typeGroups} value={view.type} onChange={type => change({ type })} display={typeOption.full || typeOption.label} className={view.type !== 'all' ? 'is-set' : ''} />
        <PopSelect label="Genre" groups={genreGroups} value={view.genre} onChange={genre => change({ genre })} display={view.genre || 'All genres'} className={view.genre ? 'is-set' : ''} />
        <PopSelect label="Year" groups={yearGroups(view.tab)} value={view.year} onChange={year => change({ year })} display={view.year || 'Any year'} className={view.year ? 'is-set' : ''} />
        {filtered && (
          <button type="button" className="yf-btn ar-clear" onClick={clear}>
            <svg className="yf-i" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
            Clear filters
          </button>
        )}
      </div>

      <div className="ar-head">
        <div className="ar-head-row">
          <RuneStone rune={active.rune} color={C.gold} size={isCompact ? 26 : 30} />
          <div className="ar-head-text">
            <h2>{active.label}</h2>
            <p>{active.note}</p>
          </div>
          <span className="ar-count" role="status">
            {loading ? 'Searching the archive…' : status === 'ready' && items.length > 0 && <>Showing <b>{items.length.toLocaleString()}</b>{done && ' · all'}</>}
          </span>
        </div>
        <KnotRule color={C.gold} style={{ marginTop: 12 }} />
        {source.site === 'AniList' && busy && (loading || more === 'loading') && <p role="status">AniList is busy, retrying…</p>}
      </div>

      {(loading || items.length > 0) && (
        <div className="ar-grid" ref={gridRef} aria-busy={loading || more === 'loading'}>
          {loading
            ? Array.from({ length: isCompact ? 12 : 18 }, (_, i) => <div key={i} className="ar-skel" aria-hidden="true"><i /><b /><s /></div>)
            : items.map(item => <Card key={item.key} item={item} isCompact={isCompact} />)}
        </div>
      )}
      <div className="ar-sr" aria-live="polite">{announce}</div>

      {status === 'error' && (
        <div className="ar-note is-error" role="alert">
          <RuneStone rune="ᚾ" color={C.red} size={40} />
          <p>{isOffline() ? 'You’re offline, and these titles aren’t saved on this device yet.' : `${source.site} could not be reached. These titles did not load.`}</p>
          <button type="button" className="yf-btn" onClick={retry}>Retry</button>
        </div>
      )}

      {status === 'ready' && done && items.length === 0 && (
        <div className="ar-note">
          <Filigree color={C.gold} size={12} opacity={0.45} />
          <Emblem size={44} color={C.gold} strokeWidth={1} style={{ opacity: 0.6 }} />
          <p>Nothing in the archive matches these filters.</p>
          {filtered && <button type="button" className="yf-btn" onClick={clear}>Clear filters</button>}
        </div>
      )}

      <div className="ar-end">
        {status === 'ready' && !done && (
          <>
            {more === 'error' && <p role="alert">{isOffline() ? 'You’re offline. Connect to load more titles.' : `Couldn’t load more titles from ${source.site}.`}</p>}
            <button type="button" className="ar-more" onClick={showMore} aria-disabled={more === 'loading'}>
              <span className={more === 'loading' ? 'ar-spin' : undefined}><Emblem size={15} color="currentColor" strokeWidth={1.8} /></span>
              {more === 'loading' ? 'Loading…' : more === 'error' ? 'Retry' : items.length ? 'Show more' : 'Look further'}
            </button>
          </>
        )}
        {status === 'ready' && done && items.length > 0 && (
          <>
            <span className="ar-end-rule"><Emblem size={22} color={C.gold} strokeWidth={1.3} /></span>
            <p>You’ve reached the end of the archive.</p>
          </>
        )}
      </div>

      <BackToTop onTop={backToTop} />
    </div>
  )
}
