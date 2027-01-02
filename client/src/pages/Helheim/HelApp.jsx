// Helheim's pages and the bar over them, laid out like the other realms
// (TmdbRealm/RealmApp.jsx), with the gate in its menu
import { useEffect } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import BackToTop from '../../components/BackToTop'
import ErrorBoundary from '../../components/ErrorBoundary'
import NavBar from '../../components/NavBar'
import NavSearch from '../../components/NavSearch'
import UndoToast from '../../components/UndoToast'
import { currentPage } from '../../components/archive/archiveModel'
import { useIsCompact } from '../../hooks/useMediaQuery'
import { useScrollMemory } from '../../hooks/useScrollMemory'
import { compareHref, readCompareSet } from '../../utils/compare'
import { shutHel } from '../../utils/hel'
import ArchivePage from '../TmdbRealm/ArchivePage'
import RealmCompare from '../TmdbRealm/RealmCompare'
import SearchPage from '../TmdbRealm/SearchPage'
import { FONT } from '../TmdbRealm/fonts'
import { MyListContext, useMyListState } from '../TmdbRealm/myListStore'
import { KnotRule, TreeGlyph } from '../TmdbRealm/ornaments'
import { RealmContext } from '../TmdbRealm/realmContext'
import { infoPath, kindOf } from '../TmdbRealm/entryShared'
import '../TmdbRealm/realm.css'
import Dashboard from './Dashboard'
import Info from './Info'
import MyList from './MyList'
import Person from './Person'
import { helheim } from './realm'
import { HelFace } from './theme'
import './requests'
import './Helheim.css'

const { C, pageTo, Backdrop, words, finder } = helheim
const PAGES = new Set(['Dashboard', 'Archive', 'My List', 'Search', 'Info', 'Person', 'Compare'])
const SAFE_TOP = 'env(safe-area-inset-top, 0px)'
const COLORS = { '--mid-bg': C.bg, '--mid-sea': C.primary, '--mid-gold': C.gold, '--mid-text': C.text, '--mid-sheen': C.sheen }
const quickFind = q => finder.find(q, { quick: true })

function Heading({ title }) {
  return (
    <div className="hh1" style={{ maxWidth: title === 'Dashboard' ? 1392 : undefined }}>
      <div><i /><span style={{ fontFamily: FONT.display }}>{words.realmLine}</span></div>
      <h1 key={title} className="mid-title-glow" style={{ fontFamily: FONT.deco }}>{title.toUpperCase()}</h1>
      <KnotRule color={C.gold} style={{ marginTop: 18 }} />
    </div>
  )
}

export default function HelApp() {
  const isCompact = useIsCompact(), navigate = useNavigate()
  const [params, setParams] = useSearchParams()
  const asked = currentPage(params.get('page')), page = PAGES.has(asked) ? asked : 'Dashboard'
  const id = params.get('id'), kind = params.get('kind') === 'movie' ? 'movie' : 'tv', q = params.get('q') || ''
  const my = useMyListState(helheim), { entries, showUndo } = my
  const go = (to, words) => setParams(to === 'Search' ? { page: to, q: words } : { page: to })
  useScrollMemory(page === 'Info' || page === 'Person' ? `hel:${page}:${kind}:${id}` : page === 'Search' ? `hel:Search:${q}` : `hel:${page}`)

  // Pick for me knows only the other realms: here it opens one you have planned
  useEffect(() => {
    const pick = e => {
      if (e.detail?.realm !== 'hel') return
      e.stopImmediatePropagation()
      const planned = entries.filter(x => x.status === 'Plan to Watch' && x.tmdbId), one = planned[Math.floor(Math.random() * planned.length)]
      if (one) navigate(`/helheim${infoPath(one.tmdbId, kindOf(one))}`)
      else showUndo('Nothing is planned here yet')
    }
    window.addEventListener('ygg:pick', pick, true)
    return () => window.removeEventListener('ygg:pick', pick, true)
  }, [entries, showUndo, navigate])

  const link = (key, label, to = label) => ({ key, label, icon: key, to: pageTo(to), active: page === to })
  const dashboard = link('dashboard', 'Dashboard'), myList = link('myList', 'My List')
  const archive = { ...link('archive', 'Archive'), note: 'Trending, top rated, by language and more' }
  const compare = () => compareHref('hel', readCompareSet('hel'))
  const compared = { ...link('compare', 'Compare'), to: compare(), onNavigate: () => navigate(compare()), note: 'Up to three titles side by side' }
  const gate = { key: 'gate', label: 'The gate', items: [{ key: 'seal', label: 'Seal the gate', note: 'Close Helheim and go back to the hall', rune: 'ᚺ', accent: C.primary, to: '/', onNavigate: shutHel }] }
  return (
    <RealmContext.Provider value={helheim}>
    <MyListContext.Provider value={my}>
      <div className="mid-root hel-root" style={{ ...COLORS, minHeight: '100vh', background: C.bg, color: C.text, overflowX: 'clip' }}>
        <Backdrop />
        <NavBar
          C={C} name="Helheim" runes={helheim.runes} Emblem={HelFace} Tree={TreeGlyph} isCompact={isCompact}
          home={{ to: pageTo('Dashboard'), label: 'Helheim dashboard' }}
          links={[dashboard, myList]}
          menu={{ label: 'Discover', groups: [{ key: 'explore', label: 'Explore', items: [archive, compared] }, gate] }}
          phone={{ tabs: [{ ...dashboard, label: 'Home' }, myList, archive], more: [{ key: 'explore', label: 'Explore', items: [compared] }, gate] }}
          searchLabel="Search Helheim"
          searchField={(mobile, inputRef) => <NavSearch key={mobile ? 'mobile' : 'bar'} realmKey="hel" label="Search Helheim" onSearch={words => go('Search', words)} find={quickFind} mobile={mobile} inputRef={inputRef} />}
        />
        {page === 'Archive' && <BackToTop style={{ '--bt-c': C.gold, '--bt-bg': C.surface }} />}
        <main style={{
          position: 'relative', maxWidth: 1680, margin: '0 auto',
          padding: isCompact
            ? `calc(72px + ${SAFE_TOP}) max(var(--side), env(safe-area-inset-right, 0px)) calc(var(--dock) + 52px) max(var(--side), env(safe-area-inset-left, 0px))`
            : `calc(112px + ${SAFE_TOP}) 44px 96px`,
        }}>
          {['Dashboard', 'Archive', 'Compare'].includes(page) && <Heading title={page} />}
          <ErrorBoundary key={page === 'Info' || page === 'Person' ? `${page}-${kind}-${id}` : page} colors={C} realmName="Helheim" onReturnHome={() => go('Dashboard')}>
            {page === 'Dashboard' && <Dashboard isCompact={isCompact} />}
            {page === 'Archive' && <ArchivePage />}
            {page === 'My List' && <MyList />}
            {page === 'Search' && <SearchPage />}
            {page === 'Compare' && <RealmCompare />}
            {page === 'Person' && <Person key={id} id={id} />}
            {page === 'Info' && <Info key={`${kind}-${id}`} id={id} kind={kind} />}
          </ErrorBoundary>
          <p className="hs"><button type="button" onClick={shutHel}><HelFace size={20} color="currentColor" />Seal the gate</button></p>
        </main>
        <UndoToast {...my.undoProps} accent={C.primary} />
      </div>
    </MyListContext.Provider>
    </RealmContext.Provider>
  )
}
