// "Your taste": what you actually like, read from your own scores across the
// three realms. Analytics counts things; this page says what they mean:
// the creators you trust, where you part ways with the crowd, your sweet
// spots, what you return to and what you haven't tried enough of.
import { useEffect, useMemo, useState } from 'react'
import axios from 'axios'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'
import { useIsCompact } from '../../hooks/useMediaQuery'
import { usePageTitle } from '../../hooks/usePageTitle'
import ProfileIcon from '../../components/ProfileIcon'
import Counter from '../../components/Counter'
import WorldBackdrop, { Knot } from '../../components/WorldBackdrop'
import { entryHref } from '../../components/featureTheme'
import {
  REALM_NAME, MIN_RATED, entriesFor, overview, creatorRanks, crowdModel, crowdSentence, genreCrowdSentence,
  sweetSpots, comfortModel, tagSentence, blindSpots, blindSpotSentence, headline, fmtScore, plural, capitalise,
  ratingOf, repeatsOf, realmPath, creditCoverage,
} from './tasteModel'
import { loadCredits } from './tasteCredits'
import '../Analytics/Analytics.css'
import './Taste.css'

const API = { anime: '/api/media/anime', manga: '/api/media/manga', drama: '/api/media/drama' }
const REALMS = [
  { key: 'all', label: 'All Realms', short: 'All', rune: 'ᛃ', color: '#E9C46A' },
  { key: 'anime', label: 'Alfheim', short: 'Alfheim', rune: 'ᚨ', color: '#7DF2C4' },
  { key: 'manga', label: 'Valhalla', short: 'Valhalla', rune: 'ᚹ', color: '#FF9F5A' },
  { key: 'drama', label: 'Midgard', short: 'Midgard', rune: 'ᛗ', color: '#5CC8FF' },
]
const realmOf = k => REALMS.find(r => r.key === k)
const SOURCES = { all: ['al', 'tmdb'], anime: ['al'], manga: ['al'], drama: ['tmdb'] }
const SOURCE_NAME = { al: 'AniList', tmdb: 'TMDB' }
const IDLE = { state: 'idle', done: 0, total: 0 }

const Icon = {
  tree: <svg className="ya-i" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 22V9" /><path d="M12 13l-4-3M12 11l4-3M12 16l-5 2M12 16l5 2" /><circle cx="12" cy="6" r="3" /></svg>,
  arrow: <svg className="ya-i" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14" /><path d="m13 6 6 6-6 6" /></svg>,
  up: <svg className="ya-i" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 19V5" /><path d="m6 11 6-6 6 6" /></svg>,
  down: <svg className="ya-i" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14" /><path d="m6 13 6 6 6-6" /></svg>,
  repeat: <svg className="ya-i" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 11a7 7 0 0 1 12-4.9L18 8" /><path d="M18 3.5V8h-4.5" /><path d="M20 13a7 7 0 0 1-12 4.9L6 16" /><path d="M6 20.5V16h4.5" /></svg>,
  compass: <svg className="ya-i" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8.5" /><path d="m15.5 8.5-2 5-5 2 2-5z" /></svg>,
  chart: <svg className="ya-i" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20V10M10 20V4M16 20v-7M22 20H2" /></svg>,
}

// ── Small pieces ────────────────────────────────────────────────────────────
function Panel({ title, rune, note, className = '', children, id, style }) {
  return (
    <section className={`ya-panel yz-panel ${className}`} aria-labelledby={id} style={style}>
      <div className="ya-panel-in">
        <Knot pos="tl" /><Knot pos="tr" /><Knot pos="bl" /><Knot pos="br" />
        <header className="ya-panel-h">
          <span className="yz-rune" aria-hidden="true">{rune}</span>
          <h2 id={id}>{title}</h2>
          {note && <p>{note}</p>}
        </header>
        {children}
      </div>
    </section>
  )
}

/** A cover that falls back to a plain tile when missing or broken. */
function Cover({ src, className = 'yt-cover' }) {
  const [broken, setBroken] = useState(false)
  if (!src || broken) return <span className={`${className} is-blank`} aria-hidden="true" />
  return <img className={className} src={src} alt="" loading="lazy" decoding="async" onError={() => setBroken(true)} />
}

function TitleCard({ e, children }) {
  const href = entryHref(e.__type, e)
  const inner = (
    <>
      <Cover src={e.coverImage} className="yt-card-img" />
      <span className="yz-card-text">
        <span className="yz-card-title">{e.title}</span>
        <span className="yz-card-meta">{children}</span>
      </span>
    </>
  )
  return href ? <Link to={href} className="yz-card">{inner}</Link> : <div className="yz-card">{inner}</div>
}

function Stat({ label, value, suffix, note, rune, isCompact, text }) {
  return (
    <div className="yz-stat">
      <span className="yz-stat-rune" aria-hidden="true">{rune}</span>
      <div className="yz-stat-val">
        {text != null ? <span className="yt-stat-text ya-num">{text}</span> : (
          <Counter
            value={value} fontSize={isCompact ? 28 : 38} padding={4} gap={1}
            horizontalPadding={0} borderRadius={0} gradientHeight={0}
            textColor="#E8F4F0" fontWeight={700}
            counterStyle={{ fontFamily: '"Cinzel", serif' }}
          />
        )}
        {suffix && <small>{suffix}</small>}
      </div>
      <div className="yz-stat-label">{label}</div>
      {note && <div className="yz-stat-note">{note}</div>}
    </div>
  )
}

/** What the credit lookups are doing, for the sections that need them. */
function CreditStatus({ status, sources, onRetry }) {
  const list = sources.map(k => ({ k, ...status[k] }))
  const loading = list.filter(s => s.state === 'loading')
  const offline = list.filter(s => s.state === 'offline')
  const bad = list.filter(s => s.state === 'failed' || s.state === 'partial')
  if (loading.length) {
    const done = loading.reduce((a, s) => a + s.done, 0)
    const total = loading.reduce((a, s) => a + s.total, 0)
    return <p className="yt-status" role="status">Reading the credits of your rated titles… {done} of {total}</p>
  }
  if (offline.length) {
    return <p className="yt-status" role="status">Credits and community scores need a connection. Showing only what&rsquo;s stored on this device.</p>
  }
  if (bad.length) {
    return (
      <div className="ya-warn yt-warn" role="alert">
        <span>Couldn&rsquo;t reach {bad.map(s => SOURCE_NAME[s.k]).join(' or ')} for {bad.some(s => s.state === 'partial') ? 'some' : 'the'} credits. Showing what did load.</span>
        <button type="button" className="ya-warn-btn" onClick={onRetry}>Retry</button>
      </div>
    )
  }
  return null
}

function CreatorList({ title, rows, empty }) {
  return (
    <div className="yt-crs">
      <h3 className="yz-h3">{title}</h3>
      {rows.length ? (
        <ol className="yt-cr-list">
          {rows.map((r, i) => {
            const titles = r.entries.slice().sort((a, b) => ratingOf(b) - ratingOf(a))
            const names = [...new Set(titles.map(e => e.title))]
            const body = (
              <>
                <span className="yt-cr-rank ya-num" aria-hidden="true">{i + 1}</span>
                <span className="yt-cr-body">
                  <span className="yt-cr-name">{r.label}</span>
                  <span className="yt-cr-meta">{r.role ? `${r.role} · ` : ''}{names.join(', ')}</span>
                  <span className="yt-cr-covers" aria-hidden="true">
                    {titles.slice(0, 4).map(e => <Cover key={e._id || e.title} src={e.coverImage} />)}
                  </span>
                </span>
                <span className="yt-cr-score">
                  <b className="ya-num">{fmtScore(r.avg)}</b>
                  <small>{plural(r.n, 'title')}</small>
                </span>
              </>
            )
            return (
              <li key={r.key}>
                {r.href ? <Link to={r.href} className="yt-cr">{body}</Link> : <div className="yt-cr">{body}</div>}
              </li>
            )
          })}
        </ol>
      ) : <p className="yz-empty">{empty}</p>}
    </div>
  )
}

// ── Page ────────────────────────────────────────────────────────────────────
export default function TastePage() {
  const { user, loading: authLoading } = useAuth()
  const navigate = useNavigate()
  const isCompact = useIsCompact()
  usePageTitle('Your taste')

  const [data, setData] = useState({ anime: [], manga: [], drama: [] })
  const [loadedFor, setLoadedFor] = useState(null)
  const [failed, setFailed] = useState([])
  const [attempt, setAttempt] = useState(0)
  const [realm, setRealm] = useState('all')
  // Credits: whose they are, the records, and each source's status
  const [cred, setCred] = useState({ key: null, credits: {}, al: IDLE, tmdb: IDLE })
  const [credTry, setCredTry] = useState(0)

  const userKey = user ? String(user.id ?? user._id ?? user.email ?? 'user') : null
  const loading = loadedFor !== userKey

  useEffect(() => {
    if (!userKey) return undefined
    let live = true
    const keys = ['anime', 'manga', 'drama']
    Promise.allSettled(keys.map(k => axios.get(API[k]))).then(rs => {
      if (!live) return
      const next = {}
      const bad = []
      rs.forEach((r, i) => {
        next[keys[i]] = r.status === 'fulfilled' && Array.isArray(r.value.data) ? r.value.data : []
        if (r.status === 'rejected') bad.push(keys[i])
      })
      setData(next)
      setFailed(bad)
      setLoadedFor(userKey)
    })
    return () => { live = false }
  }, [userKey, attempt])

  const everything = useMemo(() => entriesFor(data, 'all'), [data])

  // Credits for every realm at once, so switching realms needs no new requests
  useEffect(() => {
    if (!userKey || loadedFor !== userKey) return undefined
    let live = true
    loadCredits(userKey, everything, u => setCred({ key: userKey, ...u }), () => live)
    return () => { live = false }
  }, [userKey, loadedFor, everything, credTry])

  // Opened offline: read the credits once the connection is back
  const waiting = cred.key === userKey && (cred.al.state === 'offline' || cred.tmdb.state === 'offline')
  useEffect(() => {
    if (!waiting) return undefined
    const again = () => setCredTry(n => n + 1)
    window.addEventListener('online', again, { once: true })
    return () => window.removeEventListener('online', again)
  }, [waiting])

  const credits = cred.key === userKey ? cred.credits : null
  const status = cred.key === userKey ? cred : { al: IDLE, tmdb: IDLE }
  const retry = () => { setLoadedFor(null); setAttempt(n => n + 1) }
  const retryCredits = () => setCredTry(n => n + 1)

  const R = realmOf(realm)
  const entries = useMemo(() => entriesFor(data, realm), [data, realm])
  const ov = useMemo(() => overview(entries), [entries])
  const prior = ov.mean
  const creators = useMemo(() => creatorRanks(entries, credits || {}, { prior }), [entries, credits, prior])
  const crowd = useMemo(() => crowdModel(entries, credits || {}), [entries, credits])
  const spots = useMemo(() => sweetSpots(entries, { prior }), [entries, prior])
  const comfort = useMemo(() => comfortModel(entries, { prior }), [entries, prior])
  const blind = useMemo(() => blindSpots(entries, { prior }), [entries, prior])
  const head = useMemo(() => headline({ entries, crowd, creators, prior }), [entries, crowd, creators, prior])
  const coverage = useMemo(() => creditCoverage(entries, credits || {}), [entries, credits])

  if (authLoading || (user && loading)) {
    return (
      <div className="ya"><WorldBackdrop />
        <main className="ya-main yz-main" aria-busy="true" aria-label="Loading your taste profile">
          <div className="yz-skel" style={{ height: 220, marginTop: 96 }} />
          <div className="yz-skel" style={{ height: 320, marginTop: 20 }} />
        </main>
      </div>
    )
  }
  if (!user) {
    return (
      <div className="ya">
        <WorldBackdrop />
        <div className="ya-gate">
          <section className="ya-panel">
            <div className="ya-panel-in">
              <Knot pos="tl" /><Knot pos="tr" /><Knot pos="bl" /><Knot pos="br" />
              <span className="ya-none-rune" aria-hidden="true">ᚷ</span>
              <h1>Your taste</h1>
              <p>Sign in to see what you truly love, read from your own scores across all three realms.</p>
              <button type="button" className="ya-rune-btn" onClick={() => navigate('/profile', { state: { from: '/taste' } })}>
                <span className="ya-orn" aria-hidden="true" /><span>Sign In</span><span className="ya-orn" aria-hidden="true" />
              </button>
            </div>
          </section>
        </div>
      </div>
    )
  }

  const loadFailed = realm === 'all' ? failed.length === 3 : failed.includes(realm)
  const empty = entries.length === 0
  const sources = SOURCES[realm]
  const creditBusy = sources.some(k => status[k].state === 'loading')
  const creditOffline = sources.some(k => status[k].state === 'offline')
  const creditWord = creditOffline ? 'Credits need a connection.' : creditBusy ? 'Still reading the credits…' : null
  const showStudios = realm === 'all' || realm === 'anime'
  const showCast = realm === 'all' || realm === 'drama'
  const crowdTotal = crowd.n
  const spotsWithWords = spots.filter(s => s.sentence)
  const rateMore = (n = MIN_RATED) => `Rate ${plural(Math.max(1, n - ov.n), 'more title')} to see this.`

  return (
    <div className="ya yz yt" style={{ '--accent': R.color }}>
      <WorldBackdrop />
      <header className="ya-bar">
        <div className="ya-brand"><span className="ya-brand-seal" aria-hidden="true">ᚷ</span><b>Your taste</b></div>
        <button type="button" className="ya-home" onClick={() => navigate('/')} aria-label="Back to Yggdrasil">{Icon.tree}<span>Yggdrasil</span></button>
        <ProfileIcon borderColor="rgba(201,168,76,0.45)" size={isCompact ? 32 : 36} />
      </header>

      <main className="ya-main yz-main">
        <section className="yz-chronicle" aria-labelledby="yt-h1">
          <p className="ya-kicker">Your taste</p>
          <h1 id="yt-h1" className="yz-h1">
            {loadFailed ? <>Couldn&rsquo;t load {realm === 'all' ? 'your lists' : R.label}</>
              : empty ? <>Nothing tracked in {R.label} yet</>
              : !ov.enough ? <>Rate a few more titles and your taste comes into focus</>
              : head?.map((p, k) => (p.em ? <em key={k}>{p.em}</em> : <span key={k}>{p.text}</span>))}
          </h1>

          <div className="yz-controls">
            <div className="yz-seg" role="group" aria-label="Realm">
              {REALMS.map(r => (
                <button key={r.key} type="button" aria-pressed={realm === r.key} style={{ '--c': r.color }} onClick={() => setRealm(r.key)}>
                  <span aria-hidden="true">{r.rune}</span>{isCompact ? r.short : r.label}
                </button>
              ))}
            </div>
          </div>

          {loadFailed && (
            <div className="yz-state" role="alert">
              <p>Your data is safe; the connection failed. Try again in a moment.</p>
              <button type="button" className="ya-rune-btn" onClick={retry}>
                <span className="ya-orn" aria-hidden="true" /><span>Retry</span><span className="ya-orn" aria-hidden="true" />
              </button>
            </div>
          )}
          {!loadFailed && empty && (
            <div className="yz-state">
              <p>Add and rate a few titles and this page will tell you what you love.</p>
              {realm !== 'all' && <Link className="yt-pill" to={realmPath(realm)}>{Icon.compass}<span>Go to {R.label}</span></Link>}
            </div>
          )}
          {!loadFailed && !empty && realm === 'all' && failed.length > 0 && (
            <div className="ya-warn yz-warn" role="alert">
              <span>Couldn&rsquo;t load {failed.map(k => realmOf(k).label).join(' and ')}; this profile leaves {failed.length > 1 ? 'them' : 'it'} out.</span>
              <button type="button" className="ya-warn-btn" onClick={retry}>Retry</button>
            </div>
          )}
          {!loadFailed && !empty && !ov.enough && (
            <p className="yz-state">
              {ov.n === 0 ? 'None of these titles has a score yet.' : `Only ${plural(ov.n, 'title')} rated so far.`}
              {' '}Score at least {MIN_RATED} and your profile starts to take shape.
            </p>
          )}

          {!empty && !loadFailed && ov.enough && (
            <div className="yz-stats">
              <Stat isCompact={isCompact} rune="ᛏ" label="Rated" value={ov.n} note={`of ${entries.length} tracked`} />
              <Stat isCompact={isCompact} rune="ᚷ" label="Your average" value={+ov.mean.toFixed(1)} suffix="/10" note="across rated titles" />
              <Stat
                isCompact={isCompact} rune="ᛗ" label="Vs. the crowd"
                text={crowd.ready ? `${crowd.offset >= 0 ? '+' : '−'}${fmtScore(Math.abs(crowd.offset))}` : '—'}
                note={crowd.ready ? `over ${plural(crowdTotal, 'title')}` : creditWord || 'needs community scores'}
              />
              <Stat isCompact={isCompact} rune="ᛉ" label="Repeat visits" value={comfort.rewatched.length} note="titles you went back to" />
            </div>
          )}

          {!empty && !loadFailed && (
            <p className="yt-also">
              <Link className="yt-pill" to="/analytics">{Icon.chart}<span>Counts, hours and charts live in Analytics</span></Link>
            </p>
          )}
        </section>

        {!empty && !loadFailed && (
          <div className="ya-grid yz-grid">
            {/* ── Creators ── */}
            <Panel id="yt-creators" title="Creators you love" rune="ᛞ" note="ranked by your scores, two titles or more" className="ya-span-12" style={{ '--i': 0 }}>
              <CreditStatus status={status} sources={sources} onRetry={retryCredits} />
              {!ov.enough ? <p className="yz-empty">{rateMore()}</p> : (
                <>
                  <div className="yt-cr-cols">
                    {showStudios && (
                      <CreatorList
                        title="Studios" rows={creators.studios}
                        empty={creditBusy ? 'Gathering studios…' : creditOffline && !coverage.have ? 'Needs a connection.' : 'No studio made two of your rated anime yet.'}
                      />
                    )}
                    <CreatorList
                      title={realm === 'manga' ? 'Authors & artists' : realm === 'anime' ? 'Directors & key staff' : 'The people behind them'}
                      rows={creators.makers}
                      empty={creditBusy ? 'Gathering names…' : creditOffline && !coverage.have ? 'Needs a connection.' : 'No one made two of your rated titles yet.'}
                    />
                    {showCast && (
                      <CreatorList
                        title="Faces you follow" rows={creators.cast}
                        empty={creditBusy ? 'Gathering casts…' : creditOffline && !coverage.have ? 'Needs a connection.' : 'No lead actor appears in two of your rated dramas yet.'}
                      />
                    )}
                  </div>
                  <p className="yt-fine">
                    Your average for each, pulled toward your overall {fmtScore(prior)} until there are enough titles to trust it.
                    {coverage.rated > coverage.have && !creditBusy ? ` Credits loaded for ${coverage.have} of ${coverage.rated} rated titles.` : ''}
                  </p>
                </>
              )}
            </Panel>

            {/* ── Crowd ── */}
            <Panel id="yt-crowd" title="You vs. the crowd" rune="ᛗ" note="your score beside the community’s" className="ya-span-7" style={{ '--i': 1 }}>
              {!crowd.ready ? (
                <p className="yz-empty">
                  {!ov.enough ? rateMore() : creditBusy ? 'Fetching community scores…' : creditOffline ? 'Community scores need a connection.' : 'Not enough of your rated titles have a community score yet.'}
                </p>
              ) : (
                <>
                  <p className="yt-lede">{crowdSentence(crowd.offset)}</p>
                  <div className="yt-agree" role="img" aria-label={`You agree with the crowd, within one point, on ${Math.round(crowd.agree * 100)} percent of ${crowd.n} titles`}>
                    <span className="yt-agree-bar"><span style={{ width: `${Math.round(crowd.agree * 100)}%` }} /></span>
                    <span className="yt-agree-txt"><b className="ya-num">{Math.round(crowd.agree * 100)}%</b> within a point of the crowd · {plural(crowd.n, 'title')}</span>
                  </div>
                  <div className="yt-takes">
                    <div>
                      <h3 className="yz-h3"><span className="yt-up">{Icon.up}</span>You loved them more</h3>
                      {crowd.above.length ? (
                        <div className="yz-cards is-small">
                          {crowd.above.slice(0, 3).map(p => (
                            <TitleCard key={p.e._id || p.e.title} e={p.e}>You {fmtScore(p.you)} · crowd {fmtScore(p.crowd)}</TitleCard>
                          ))}
                        </div>
                      ) : <p className="yz-empty">No big gaps upward: nothing you rated 1.5 or more above the crowd.</p>}
                    </div>
                    <div>
                      <h3 className="yz-h3"><span className="yt-down">{Icon.down}</span>You weren&rsquo;t convinced</h3>
                      {crowd.below.length ? (
                        <div className="yz-cards is-small">
                          {crowd.below.slice(0, 3).map(p => (
                            <TitleCard key={p.e._id || p.e.title} e={p.e}>You {fmtScore(p.you)} · crowd {fmtScore(p.crowd)}</TitleCard>
                          ))}
                        </div>
                      ) : <p className="yz-empty">No big gaps downward: nothing you rated 1.5 or more below the crowd.</p>}
                    </div>
                  </div>
                  {crowd.byGenre.length > 0 && (
                    <>
                      <h3 className="yz-h3">Where you part ways</h3>
                      <ul className="yt-lines">
                        {crowd.byGenre.slice(0, 3).map(g => <li key={g.genre}>{genreCrowdSentence(g)}</li>)}
                      </ul>
                    </>
                  )}
                </>
              )}
            </Panel>

            {/* ── Sweet spot ── */}
            <Panel id="yt-spot" title="Your sweet spot" rune="ᛇ" note="length, era, format, origin" className="ya-span-5" style={{ '--i': 2 }}>
              {!ov.enough ? <p className="yz-empty">{rateMore()}</p> : spotsWithWords.length ? (
                <ul className="yt-spots">
                  {spotsWithWords.map(s => (
                    <li key={s.key}>
                      <span className="yt-spot-k">{s.title}</span>
                      <p>{s.sentence}</p>
                      <span className="yt-spot-rows">
                        {s.rows.slice(0, 3).map((r, k) => (
                          <span key={r.key} className={k === 0 ? 'is-best' : ''}>{capitalise(r.label)} <b className="ya-num">{fmtScore(r.avg)}</b></span>
                        ))}
                      </span>
                    </li>
                  ))}
                </ul>
              ) : <p className="yz-empty">Rate titles of different lengths and eras (two or more of each) to find your sweet spot.</p>}
            </Panel>

            {/* ── Comfort ── */}
            <Panel id="yt-comfort" title="What you return to" rune="ᛚ" note="rewatches, rereads and moods" className="ya-span-6" style={{ '--i': 3 }}>
              {comfort.rewatched.length > 0 ? (
                <div className="yz-cards is-small">
                  {comfort.rewatched.slice(0, 4).map(e => (
                    <TitleCard key={e._id || e.title} e={e}>
                      <span className="yt-inline">{Icon.repeat}</span>{repeatsOf(e)}× again{ratingOf(e) != null ? ` · you gave it ${fmtScore(ratingOf(e))}` : ''}
                    </TitleCard>
                  ))}
                </div>
              ) : <p className="yz-empty">Nothing rewatched or reread yet. Log a repeat visit on a title and it shows here.</p>}
              {comfort.tags.length > 0 ? (
                <>
                  <h3 className="yz-h3">Moods that work on you</h3>
                  <ul className="yt-lines">{comfort.tags.slice(0, 3).map(t => <li key={t.key}>{tagSentence(t)}</li>)}</ul>
                </>
              ) : ov.enough && (
                <p className="yt-fine">
                  {comfort.tagged
                    ? 'None of your mood tags has two rated titles scoring above your average yet.'
                    : 'Tag titles with moods (cosy, cried, slow burn…) and the ones you score highest appear here.'}
                </p>
              )}
            </Panel>

            {/* ── Blind spots ── */}
            <Panel id="yt-blind" title="Blind spots" rune="ᚲ" note="barely tried, rated highly" className="ya-span-6" style={{ '--i': 4 }}>
              {!ov.enough ? <p className="yz-empty">{rateMore()}</p> : blind.length ? (
                <ul className="yt-blind">
                  {blind.map(b => (
                    <li key={`${b.realm}:${b.genre}`}>
                      <p>{blindSpotSentence(b)}</p>
                      {b.href && (
                        <Link className="yt-pill" to={b.href} aria-label={`Explore ${b.genre} in ${REALM_NAME[b.realm]}`}>
                          {Icon.compass}<span>Explore {b.genre}</span>
                        </Link>
                      )}
                    </li>
                  ))}
                </ul>
              ) : <p className="yz-empty">No hidden favourites: the genres you rate highly are ones you already watch and read plenty of.</p>}
            </Panel>
          </div>
        )}
      </main>
    </div>
  )
}
