// A realm's navbar: the shared bar (NavBar.jsx) with Dashboard, My List and
// Discover ▾ (Archive, Compare and Analytics; Oracle, Chronicle and Legends), and the realm's own
// search in it (NavSearch.jsx). A phone's bottom bar has Home (the Dashboard),
// My List, Search, Archive and More.
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { compareHref, readCompareSet } from '../utils/compare'
import BackToTop from './BackToTop'
import NavBar from './NavBar'
import NavSearch from './NavSearch'

/**
 * Props, besides NavBar's own (C, name, runes, Emblem, Tree, isCompact):
 *   realmKey       a REALM_META key (Compare, the search)
 *   links          { dashboard, archive, myList } as { to }
 *   active         'dashboard' | 'archive' | 'myList' | 'compare' | null
 *   search         { label, onSearch(q), find(q) }: the realm's search
 *                  ("Search anime"), its own search runner, and its
 *                  finder's quick search
 */
export default function RealmNav({ realmKey, links, active, search, ...bar }) {
  const navigate = useNavigate()
  const { user, loading } = useAuth()
  const signedOut = !loading && !user
  // Your own pages need an account: signed out, each one goes to sign-in,
  // which brings you back afterwards
  const mine = to => (signedOut ? { to: '/profile', state: { from: to } } : { to })
  // Compare opens with whatever was being compared in this tab
  const compare = () => compareHref(realmKey, readCompareSet(realmKey))
  const lit = items => items.map(i => ({ ...i, active: i.key === active }))
  const [dashboard, myList, archive, compared] = lit([
    { key: 'dashboard', label: 'Dashboard', icon: 'dashboard', ...links.dashboard },
    { key: 'myList', label: 'My List', icon: 'myList', ...links.myList },
    { key: 'archive', label: 'Archive', note: 'Trending, top rated, upcoming and more', icon: 'archive', ...links.archive },
    { key: 'compare', label: 'Compare', note: 'Up to three titles side by side', icon: 'compare', to: compare(), onNavigate: () => navigate(compare()) },
  ])
  const [oracle, chronicle, analytics, legends] = [
    { key: 'oracle', label: 'Oracle', note: 'Your taste, and what to watch next', icon: 'oracle', ...mine('/oracle') },
    { key: 'chronicle', label: 'Chronicle', note: 'Everything you watched and read', icon: 'chronicle', ...mine('/chronicle') },
    { key: 'analytics', label: 'Analytics', note: 'Your lists in numbers', icon: 'analytics', ...mine('/analytics') },
    { key: 'legends', label: 'Legends', note: 'Your Top 10 actresses and actors', icon: 'legends', ...mine('/legends') },
  ]
  const saga = { key: 'saga', label: 'Your saga', note: signedOut ? 'Sign in' : null }
  return (
    <>
      <NavBar
        {...bar}
        home={{ ...links.dashboard, label: `${bar.name} dashboard` }}
        links={[dashboard, myList]}
        menu={{ label: 'Discover', groups: [{ key: 'explore', label: 'Explore', items: [archive, compared, analytics] }, { ...saga, items: [oracle, chronicle, legends] }] }}
        phone={{
          tabs: [{ ...dashboard, label: 'Home' }, myList, archive],
          more: [{ key: 'explore', label: 'Explore', items: [compared, analytics] }, { ...saga, items: [oracle, chronicle, legends] }],
        }}
        searchLabel={search.label}
        searchField={(mobile, inputRef) => (
          <NavSearch key={mobile ? 'mobile' : 'bar'} realmKey={realmKey} {...search} mobile={mobile} inputRef={inputRef} />
        )}
      />
      {active === 'archive' && <BackToTop style={{ '--bt-c': bar.C.gold, '--bt-bg': bar.C.surface }} />}
    </>
  )
}
