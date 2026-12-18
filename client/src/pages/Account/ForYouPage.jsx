// /for-you — recommendations built from your own ratings in all three realms,
// plus the same stories across realms (an anime's manga, a manga's anime).
import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import axios from 'axios'
import { useAuth } from '../../context/AuthContext'
import { usePageTitle } from '../../hooks/usePageTitle'
import { recommendAniList, recommendDramas } from '../../utils/recommend'
import { addToPlan } from '../../utils/quickAdd'
import { tmdbPosterProps } from '../../utils/display'
import WorldBackdrop, { Knot, NAME_RUNES } from '../../components/WorldBackdrop'
import { themeVars, WORLD_THEME, REALM_META, infoHref } from '../../components/featureTheme'
import { I } from '../../components/FeatureIcons'
import '../Profile/Profile.css'
import './Account.css'
import '../../components/Features.css'
import './Explore.css'

const HIDDEN_KEY = 'ygg:fy-hidden:'
const readHidden = uid => {
  try { return new Set(JSON.parse(localStorage.getItem(HIDDEN_KEY + uid) || '[]')) } catch { return new Set() }
}
const writeHidden = (uid, set) => {
  try { localStorage.setItem(HIDDEN_KEY + uid, JSON.stringify([...set].slice(-500))) } catch { /* storage full */ }
}
const yearOf = d => (d ? String(d).slice(0, 4) : '')

export default function ForYouPage() {
  const { user, loading } = useAuth()
  const navigate = useNavigate()
  usePageTitle('For You')
  const [lists, setLists] = useState(null)
  const [recs, setRecs] = useState(null)
  const [dramas, setDramas] = useState(null)
  const [error, setError] = useState('')
  const [hidden, setHidden] = useState(() => new Set())
  const [added, setAdded] = useState({}) // key -> 'busy' | 'ok' | message

  const load = useCallback(() => {
    setError(''); setRecs(null); setDramas(null)
    Promise.all(['anime', 'manga', 'drama'].map(r => axios.get(`/api/media/${r}`).then(res => [r, Array.isArray(res.data) ? res.data : []])))
      .then(pairs => setLists(Object.fromEntries(pairs)))
      .catch(() => setError('Couldn’t load your lists. Please try again.'))
  }, [])
  useEffect(() => { if (user) { setHidden(readHidden(user.id)); load() } }, [user?.id]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!lists || !user) return undefined
    let live = true
    const h = readHidden(user.id)
    recommendAniList(lists, h).then(r => { if (live) setRecs(r) }).catch(() => { if (live) setRecs({ anime: [], manga: [], cross: [], seeds: { anime: 0, manga: 0 }, failed: true }) })
    recommendDramas(lists.drama, h).then(r => { if (live) setDramas(r) }).catch(() => { if (live) setDramas({ items: [], seeds: 0, failed: true }) })
    return () => { live = false }
  }, [lists, user])

  const hide = key => {
    setHidden(prev => {
      const next = new Set(prev); next.add(key)
      writeHidden(user.id, next)
      return next
    })
  }
  const add = async (key, realm, item, kind) => {
    setAdded(a => ({ ...a, [key]: 'busy' }))
    try {
      await addToPlan(realm, item, { kind })
      setAdded(a => ({ ...a, [key]: 'ok' }))
    } catch (err) {
      setAdded(a => ({ ...a, [key]: err.message || 'Failed' }))
    }
  }

  const sections = useMemo(() => {
    if (!recs) return null
    const mk = (realm, c) => ({
      key: `${realm}:${c.item.id}`,
      realm,
      title: c.item.title,
      cover: c.item.thumb || c.item.cover,
      href: infoHref(realm, c.item.id),
      meta: [c.item.year, realm === 'manga' ? (c.item.chapters ? `${c.item.chapters} ch` : '') : (c.item.episodes ? `${c.item.episodes} eps` : '')].filter(Boolean).join(' · '),
      score: c.item.score,
      reason: c.reason ? <>{c.reason} <em>{c.seedTitle}</em></> : <>Because you loved <em>{c.seedTitle}</em>{c.seeds > 1 ? ` and ${c.seeds - 1} more` : ''}</>,
      onAdd: () => add(`${realm}:${c.item.id}`, realm, c.item),
    })
    return {
      anime: recs.anime.map(c => mk('anime', c)),
      manga: recs.manga.map(c => mk('manga', c)),
      cross: recs.cross.map(c => mk(c.realm, c)),
    }
  }, [recs])
  const dramaCards = useMemo(() => (dramas?.items || []).map(c => {
    const it = c.item
    const poster = tmdbPosterProps(it.poster_path, '136px')
    return {
      key: `drama:${c.key}`,
      realm: 'drama',
      title: it.name || it.title || it.original_name || 'Untitled',
      cover: poster.src,
      srcSet: poster.srcSet,
      href: infoHref('drama', it.id, it.kind),
      meta: [yearOf(it.first_air_date || it.release_date), it.kind === 'movie' ? 'Film' : 'Series'].filter(Boolean).join(' · '),
      score: it.vote_average ? Math.round(it.vote_average * 10) / 10 : null,
      reason: <>Because you loved <em>{c.seedTitle}</em>{c.seeds > 1 ? ` and ${c.seeds - 1} more` : ''}</>,
      onAdd: () => add(`drama:${c.key}`, 'drama', it, it.kind),
    }
  }), [dramas])

  if (!loading && !user) return <Navigate to="/profile" replace state={{ from: '/for-you' }} />
  const shared = { hidden, added, onHide: hide, onRetry: load }
  const visibleCross = (sections?.cross || []).filter(c => !hidden.has(c.key))

  return (
    <div className="yp">
      <WorldBackdrop />
      <header className="yp-top">
        <button type="button" className="yp-back" onClick={() => navigate('/profile')}>
          <svg className="yp-i" viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7" /><path d="M8 12h12" /></svg>
          <span>Your Legend</span>
        </button>
        <span className="yp-top-runes" aria-hidden="true">{NAME_RUNES}</span>
      </header>
      <main className="yp-main">
        <section className="yp-panel is-wide" aria-labelledby="fy-title">
          <div className="yp-panel-in">
            <Knot pos="tl" /><Knot pos="tr" /><Knot pos="bl" /><Knot pos="br" />
            <div className="yp-head">
              <p className="yp-kicker">Whispers of the Norns</p>
              <h1 className="yp-title" id="fy-title">For You</h1>
              <p className="xf-hint" style={{ textAlign: 'center', marginTop: 10 }}>Picked from the titles you rated highest. Tap × on anything you don’t want to see again.</p>
              <div className="yp-braid" aria-hidden="true" />
            </div>
            <div className="ya-body">
              {error && (
                <div className="ya-form">
                  <div className="yp-error" role="alert"><span>{error}</span></div>
                  <div className="ya-row-end"><button type="button" className="ya-btn is-ghost" onClick={load}>Try again</button></div>
                </div>
              )}
              {!lists && !error && <p className="ya-progress" role="status">Consulting the Norns…</p>}
              {lists && (
                <>
                  <RecSection {...shared} id="fy-anime" rune="ᚨ" realm="anime" title="Anime for you" sub="From Alfheim" cards={sections?.anime} seeds={recs?.seeds.anime} loadingNow={!recs} failed={recs?.failed && !recs.anime.length} />
                  <RecSection {...shared} id="fy-manga" rune="ᛏ" realm="manga" title="Manga for you" sub="From Valhalla" cards={sections?.manga} seeds={recs?.seeds.manga} loadingNow={!recs} failed={recs?.failed && !recs.manga.length} />
                  <RecSection {...shared} id="fy-drama" rune="ᛗ" realm="drama" title="Dramas for you" sub="From Midgard" cards={dramaCards} seeds={dramas?.seeds} loadingNow={!dramas} failed={dramas?.failed} />
                  {visibleCross.length > 0 && (
                    <RecSection {...shared} id="fy-cross" rune="ᚱ" realm="cross" title="Across the realms" sub="The same stories, told another way" cards={sections.cross} seeds={1} loadingNow={false} failed={false} />
                  )}
                </>
              )}
              <p className="ya-foot-link"><Link to="/history">See your history</Link></p>
            </div>
            <div className="yp-foot" aria-hidden="true">{NAME_RUNES}</div>
          </div>
        </section>
      </main>
    </div>
  )
}

function RecSection({ id, rune, title, sub, realm, cards, seeds, loadingNow, failed, hidden, added, onHide, onRetry }) {
  const visible = (cards || []).filter(c => !hidden.has(c.key))
  const meta = REALM_META[realm]
  return (
    <section className="ya-card xf-sec yf" style={themeVars({ ...WORLD_THEME, primary: meta?.accent || WORLD_THEME.primary })} aria-labelledby={id}>
      <header className="ya-card-h"><span className="ya-card-rune" aria-hidden="true">{rune}</span><div><h2 id={id}>{title}</h2><p>{sub}</p></div></header>
      {loadingNow && <div className="yf-rail" aria-busy="true">{[0, 1, 2, 3, 4].map(i => <span key={i} className="yf-skel" />)}</div>}
      {!loadingNow && failed && <p className="yf-error" role="alert">{realm === 'drama' ? 'TMDB' : 'AniList'} didn’t answer. <button type="button" className="yf-btn is-small" onClick={onRetry}>Try again</button></p>}
      {!loadingNow && !failed && visible.length === 0 && meta && (seeds === 0
        ? <p className="xf-hint">Rate a few {realm === 'manga' ? 'manga you’ve read' : realm === 'drama' ? 'dramas you’ve watched' : 'anime you’ve watched'} and suggestions appear here. <Link to={`${meta.path}?page=My%20List`}>Open {meta.name}</Link></p>
        : <p className="xf-hint">Nothing new to suggest right now. Come back after you rate more.</p>)}
      {!loadingNow && visible.length > 0 && (
        <div className="yf-rail">
          {visible.map(c => {
            const state = added[c.key]
            const failedAdd = typeof state === 'string' && state !== 'busy' && state !== 'ok'
            return (
              <div key={c.key} className="yf-card" style={{ '--accent': REALM_META[c.realm].accent }}>
                <Link to={c.href} className="yf-card-cover" aria-label={`${c.title}, open in ${REALM_META[c.realm].name}`}>
                  {c.cover ? <img src={c.cover} srcSet={c.srcSet} sizes="136px" alt="" loading="lazy" decoding="async" /> : null}
                  {realm !== c.realm && <span className="yf-card-badge">{REALM_META[c.realm].name}</span>}
                  {c.score ? <span className="xf-score">★ {c.score.toFixed(1)}</span> : null}
                </Link>
                <Link to={c.href} className="yf-card-t" style={{ textDecoration: 'none' }} tabIndex={-1}>{c.title}</Link>
                {c.meta && <span className="yf-card-m">{c.meta}</span>}
                <span className="xf-reason">{c.reason}</span>
                <span className="xf-acts">
                  {state === 'ok'
                    ? <span className="yf-gap-done">Added</span>
                    : (
                      <button type="button" className="yf-btn is-small" disabled={state === 'busy'} onClick={c.onAdd} title={failedAdd ? state : `Add to ${REALM_META[c.realm].plan}`} aria-label={`Add ${c.title} to ${REALM_META[c.realm].plan}`}>
                        {state === 'busy' ? '…' : <>{I.plus}<span>{failedAdd ? 'Retry' : 'Plan'}</span></>}
                      </button>
                    )}
                  <button type="button" className="yf-icon-btn" onClick={() => onHide(c.key)} aria-label={`Not interested in ${c.title}`} title="Not interested">{I.x}</button>
                </span>
                {failedAdd && <span className="yf-card-m" role="status" style={{ color: 'var(--yf-red)' }}>{state}</span>}
              </div>
            )
          })}
        </div>
      )}
    </section>
  )
}
