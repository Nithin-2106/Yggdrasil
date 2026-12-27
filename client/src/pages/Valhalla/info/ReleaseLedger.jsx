// client/src/pages/Valhalla/info/ReleaseLedger.jsx
import { useState, useEffect, useRef } from 'react'
import { getTitle } from '../../../utils/anilistSearch'
import { fetchMangaUpdates, MU_UNAVAILABLE } from '../../../utils/mangaUpdates'
import { readHiddenLedgers, setLedgerHidden, ledgerDate } from './infoUtils'
import { forgetLatest } from '../chaptersBehind'
import { Card } from '../../../components/info/Carving'
import { look } from '../look'

// ── Release Ledger (MangaUpdates) ─────────────────────────────────────────────
// Publishers, English licence, scanlation status and the latest releases,
// which AniList doesn't track. Loads after the page; hidden when MangaUpdates
// has no confident match, or when the reader says the match is the wrong
// series (remembered per AniList id on this device). When MangaUpdates
// can't be reached, it says so and offers a retry.
export default function ReleaseLedger({ media }) {
  const [state, setState] = useState({ id: null, match: null, loading: true })
  const [attempt, setAttempt] = useState(0)
  const [hidden, setHidden] = useState(() => readHiddenLedgers().includes(media.id))

  useEffect(() => {
    if (hidden) return
    let cancelled = false
    fetchMangaUpdates(media).then(match => {
      if (!cancelled) setState({ id: media.id, match, loading: false })
    })
    return () => { cancelled = true }
  }, [media, attempt, hidden])

  // ("N behind" is worked out from the same match, so it's looked up again)
  const showAgain = useRef(null)
  const hide = () => {
    setLedgerHidden(media.id, true); forgetLatest(media.id); setHidden(true)
    // The button just pressed is gone: focus moves to the one that brings it back
    requestAnimationFrame(() => showAgain.current?.focus({ preventScroll: true }))
  }
  const unhide = () => { setLedgerHidden(media.id, false); forgetLatest(media.id); setState(s => ({ ...s, loading: true })); setHidden(false) }
  const retry = () => { setState(s => ({ ...s, loading: true })); setAttempt(a => a + 1) }

  // Offline the ledger stays out of the way, and comes back by itself
  // when the connection returns
  const [offline, setOffline] = useState(() => typeof navigator !== 'undefined' && navigator.onLine === false)
  useEffect(() => {
    const goOffline = () => setOffline(true)
    const goOnline = () => { setOffline(false); setAttempt(a => a + 1) }
    window.addEventListener('offline', goOffline)
    window.addEventListener('online', goOnline)
    return () => {
      window.removeEventListener('offline', goOffline)
      window.removeEventListener('online', goOnline)
    }
  }, [])

  const box = { look, title: 'Releases', rune: 'ᚲ' }
  if (hidden) return (
    <Card {...box}>
      <p className="ip-note">Hidden for this title, because the match was wrong.</p>
      <button ref={showAgain} type="button" className="ip-link" onClick={unhide}>Show it again</button>
    </Card>
  )

  const loading = state.loading || state.id !== media.id
  const m = loading ? null : state.match
  if (m === MU_UNAVAILABLE) return offline ? null : (
    <Card {...box}>
      <div role="status"><p className="ip-note">MangaUpdates can’t be reached right now.</p><button type="button" className="ip-btn" onClick={retry}>Try again</button></div>
    </Card>
  )
  if (loading) return <Card {...box}><div className="ip-waits" role="status" aria-label="Loading releases"><span className="ip-wait" style={{ height: 150 }} /></div></Card>
  if (!m) return null

  const publishers = type => m.publishers.filter(p => p.type === type).map(p => p.name).join(', ')
  const facts = [
    // Which series this is, so a wrong match is easy to spot
    ['Matched', <span key="m">{m.url ? <a href={m.url} target="_blank" rel="noopener noreferrer">{m.title || 'Unknown title'}</a> : m.title || 'Unknown title'}{m.year ? ` (${m.year})` : ''}</span>],
    ['Latest', m.latestChapter && `Chapter ${m.latestChapter}`],
    ['Status', m.status.length > 0 && m.status.map(line => <span key={line} className="ip-line">{line}</span>)],
    ['Scanlation', m.completed ? 'Complete' : 'Ongoing'],
    ['In English', m.licensed ? `Licensed${publishers('English') ? `: ${publishers('English')}` : ''}` : 'Not licensed'],
    ['Publisher', publishers('Original')],
    ['Anime', m.anime && [m.anime.start && `From ${m.anime.start}`, m.anime.end && `to ${m.anime.end}`].filter(Boolean).join(' ')],
    ['Rating', m.rating != null && `${Number(m.rating).toFixed(2)} / 10${m.votes ? ` · ${m.votes.toLocaleString()} votes` : ''}`],
    ['Rank', m.rank && `#${m.rank.toLocaleString()} this year`],
    ['On lists', m.lists.reading > 0 && `${m.lists.reading.toLocaleString()} reading${m.lists.wish ? ` · ${m.lists.wish.toLocaleString()} wish to` : ''}`],
  ].filter(([, value]) => value)

  return (
    <Card {...box} end={m.url && <a className="ip-link" href={m.url} target="_blank" rel="noopener noreferrer" aria-label="Open on MangaUpdates (opens a new tab)">Open</a>}>
      <div className="ip-ledger">
        <dl className="ip-facts">{facts.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
        {m.releases.length > 0 && (
          <div>
            <h3>Latest releases</h3>
            <ul>
              {m.releases.map((r, i) => (
                <li key={`${r.chapter}-${r.date}-${i}`}>
                  <b>{r.volume ? `Vol. ${r.volume} ` : ''}{r.chapter ? `Ch. ${r.chapter}` : '—'}</b>
                  <span title={r.groups.join(', ')}>{r.groups.join(', ') || 'Unknown group'}</span>
                  <time>{ledgerDate(r.date)}</time>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
      <p className="ip-foot">
        From MangaUpdates{m.lastUpdated && <>, updated {ledgerDate(m.lastUpdated)}</>}. Wrong series? <button type="button" className="ip-link" onClick={hide} aria-label={`Not this series: hide the MangaUpdates releases for ${getTitle(media)}`}>Hide it</button>
      </p>
    </Card>
  )
}
