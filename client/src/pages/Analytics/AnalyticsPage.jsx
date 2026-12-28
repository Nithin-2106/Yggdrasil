// Analytics: your year as a row of standing stones on a moor at dusk, with a
// board that reads the one you choose. Under it, four tabs of what your lists
// and history add up to, by realm.
import { useEffect, useMemo, useState } from 'react'
import axios from 'axios'
import { Link, Navigate } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'
import { useIsCompact, useMediaQuery } from '../../hooks/useMediaQuery'
import { usePageTitle } from '../../hooks/usePageTitle'
import SagaShell, { RealmSwitch } from '../../components/SagaShell'
import Scene from '../../components/saga/Scene'
import Tabs from '../../components/info/Tabs'
import { useTab } from '../../components/info/useTab'
import { Roof } from '../../components/mylist/MyListControls'
import { REALM_KEYS, REALM_META } from '../../components/featureTheme'
import { fetchHistoryYear } from '../../utils/history'
import { fullDate } from '../../utils/display'
import { buildStones, overview, rangeStart } from './analyticsModel'
import Stones, { Choice } from './Stones'
import { Follow, Rhythm, Scores, Standing } from './Boards'
import { count, fmt } from './words'
import { VARS } from './look'
import '../../components/info/InfoView.css'
import '../../components/profile/Profile.css'
import '../../components/mylist/MyList.css'
import './Analytics.css'

const RANGES = [['year', 'This year'], ['12m', '12 months'], ['all', 'All time']]
const RANGE_WORDS = { year: 'This year', '12m': 'In the last twelve months', all: 'In all' }
const NO_EVENTS = []
const TABS = [
  { key: 'stand', rune: 'ᛏ', label: 'Where you stand', short: 'Standing' },
  { key: 'scores', rune: 'ᚨ', label: 'How you score', short: 'Scores' },
  { key: 'follow', rune: 'ᚷ', label: 'What you follow', short: 'Genres' },
  { key: 'days', rune: 'ᛞ', label: 'Day by day', short: 'Days' },
]

// ── the page ────────────────────────────────────────────────────────────────
export default function AnalyticsPage() {
  const { user, loading: authLoading } = useAuth()
  const compact = useIsCompact(), phone = useMediaQuery('(max-width: 640px)'), wide = useMediaQuery('(min-width: 1180px)')
  usePageTitle('Analytics')
  const [data, setData] = useState({})
  // Whose data is loaded, so switching accounts shows loading, not old numbers
  const [loadedFor, setLoadedFor] = useState(null)
  const [failed, setFailed] = useState([]) // realms whose list failed to load
  const [attempt, setAttempt] = useState(0)
  const [histOf, setHistOf] = useState({ key: null, events: [], more: false })
  const [realm, setRealm] = useState('all')
  const [range, setRange] = useState('12m')
  const [wanted, setMetric] = useState('hours')

  const userKey = user ? (user.id ?? user._id ?? user.email ?? 'user') : null
  const hist = histOf.key === userKey ? histOf.events : NO_EVENTS
  const loading = authLoading || loadedFor !== userKey || histOf.key !== userKey

  useEffect(() => {
    if (!userKey) return undefined
    let live = true
    Promise.allSettled(REALM_KEYS.map(k => axios.get(`/api/media/${k}`))).then(rs => {
      if (!live) return
      setData(Object.fromEntries(rs.map((r, i) => [REALM_KEYS[i], r.status === 'fulfilled' && Array.isArray(r.value.data) ? r.value.data : []])))
      setFailed(REALM_KEYS.filter((_, i) => rs[i].status === 'rejected'))
      setLoadedFor(userKey)
    })
    fetchHistoryYear().catch(() => ({ events: [], more: false, failed: true }))
      .then(r => { if (live) setHistOf({ key: userKey, ...r }) })
    return () => { live = false }
  }, [userKey, attempt])
  const retry = () => { setLoadedFor(null); setHistOf({ key: null, events: [], more: false }); setAttempt(n => n + 1) }

  const entries = useMemo(() => (realm === 'all' ? REALM_KEYS : [realm]).flatMap(t => (data[t] || []).map(e => ({ ...e, __type: t }))), [data, realm])
  const events = useMemo(() => hist.filter(e => realm === 'all' || e.realm === realm), [hist, realm])
  const s = useMemo(() => overview({ entries, events, range }), [entries, events, range])
  const stones = useMemo(() => buildStones({ entries, events, range }), [entries, events, range])

  // Without your history there are no days to show
  const noHistory = !loading && !!histOf.failed
  const tabs = TABS.filter(t => t.key !== 'days' || !noHistory).map(t => (compact ? { ...t, label: t.short } : t))
  const { open, openTab, panel } = useTab(tabs)

  if (!authLoading && !user) return <Navigate to="/profile" replace state={{ from: '/analytics' }} />

  const where = realm === 'all' ? 'your lists' : REALM_META[realm].name
  const loadFailed = realm === 'all' ? failed.length === REALM_KEYS.length : failed.includes(realm)
  const empty = !entries.length
  const ready = !loading && !loadFailed && !empty
  // Hours come from history, which reaches back about a year; before that
  // there are only finish dates
  const hasHours = range !== 'all' && s.hours != null
  const metric = hasHours ? wanted : 'finished'
  const begins = histOf.more ? hist[hist.length - 1]?.at : hist.length > 0 && histOf.first
  const oldest = begins ? new Date(begins) : null
  const partial = !!oldest && (range === 'all' || oldest > rangeStart(range))

  return (
    <SagaShell className="an">
      <div className="an-page ip" style={VARS}>
        <section className="an-hero" aria-labelledby="an-title">
          <Scene place="moor" />
          <div className="an-head">
            <h1 id="an-title">Analytics</h1>
            <p className="an-words" role="status">
              {loading ? 'Reading the stones…'
                : loadFailed ? `Couldn’t load ${where}. Your data is safe; the connection failed.`
                : empty ? `Nothing in ${realm === 'all' ? 'any realm' : where} yet. Add a title and its first mark is made here.`
                : <>{RANGE_WORDS[range]} you {s.hours != null && <>spent <em>{count(s.hours, 'hour')}</em> and </>}finished <em>{count(s.finished, 'title')}</em>.</>}
            </p>
            <RealmSwitch value={realm} onChange={setRealm} />
            {!loading && loadFailed && <p className="an-start"><button type="button" className="ip-btn is-main" onClick={retry}>Try again</button></p>}
            {!loading && !loadFailed && empty && <p className="an-start">{REALM_KEYS.filter(k => realm === 'all' || realm === k).map(k => <Link key={k} className="ip-btn" to={REALM_META[k].path}>Open {REALM_META[k].name}</Link>)}</p>}
          </div>
          {ready && (
            <div className="an-stones">
              <div className="an-asks">
                {hasHours ? <Choice label="What the stones show" options={[['hours', 'Hours'], ['finished', 'Titles finished']]} value={metric} onChange={setMetric} />
                  : <p>{stones.length ? `Titles finished${range === 'all' ? ', year by year' : ''}` : 'Finish a title and its stone is raised here.'}</p>}
                <Choice label="Time range" options={RANGES} value={range} onChange={setRange} />
              </div>
              {stones.length > 0 && <Stones key={`${realm}:${range}:${metric}`} stones={stones} metric={metric} yearly={range === 'all'} wide={wide} phone={phone} />}
            </div>
          )}
        </section>

        {!loading && !loadFailed && realm === 'all' && failed.length > 0 && (
          <div className="an-alert" role="alert">
            <span>Couldn’t load {failed.map(k => REALM_META[k].name).join(' and ')}, so these numbers leave {failed.length > 1 ? 'them' : 'it'} out.</span>
            <button type="button" className="ip-btn" onClick={retry}>Try again</button>
          </div>
        )}
        {ready && noHistory && (
          <div className="an-alert" role="alert">
            <span>Couldn’t load your history, so hours, streaks and what you logged are left out.</span>
            <button type="button" className="ip-btn" onClick={retry}>Try again</button>
          </div>
        )}

        {ready && (
          <>
            <Roof />
            <div className="an-hall">
              {!noHistory && <Sums s={s} realm={realm} />}
              {!noHistory && partial && <p className="ip-note an-partial">Your {histOf.more ? 'loaded ' : ''}history begins {fullDate(oldest)}{range === 'all' ? '. Hours for all time are estimated from your lists.' : ', so what you watched or read before then isn’t counted.'}</p>}
              <Tabs label="Your numbers" tabs={tabs} open={open} phone={compact} onOpen={openTab} />
              <div className="ip-panel" id="ip-panel" role="tabpanel" aria-labelledby={`ip-tab-${open}`} tabIndex={-1} ref={panel}>
                {open === 'stand' && <Standing key={realm} entries={entries} events={events} realm={realm} failed={failed} />}
                {open === 'scores' && <Scores entries={entries} s={s} phone={phone} />}
                {open === 'follow' && <Follow key={realm} entries={entries} phone={phone} />}
                {open === 'days' && <Rhythm key={realm} entries={entries} events={events} realm={realm} phone={phone} />}
              </div>
            </div>
          </>
        )}
      </div>
    </SagaShell>
  )
}

/** What the chosen range adds up to. */
function Sums({ s, realm }) {
  const cells = [
    realm !== 'manga' && [s.episodes, s.episodes === 1 ? 'episode logged' : 'episodes logged'],
    (realm === 'all' || realm === 'manga') && [s.chapters, s.chapters === 1 ? 'chapter logged' : 'chapters logged'],
    [s.activeDays, s.activeDays === 1 ? 'day with a story' : 'days with a story'],
    [s.streak, `${s.streak === 1 ? 'day' : 'days'} in a row now, ${s.longestStreak} at best`],
    s.averageDays != null && [s.averageDays, `${s.averageDays === 1 ? 'day' : 'days'} to finish a title, on average`],
  ].filter(Boolean)
  return <div className="ip-scores an-sums">{cells.map(([n, what]) => <div key={what}><p><b>{fmt(n)}</b><small>{what}</small></p></div>)}</div>
}
