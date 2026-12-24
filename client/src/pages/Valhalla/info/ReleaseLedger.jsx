// client/src/pages/Valhalla/info/ReleaseLedger.jsx
import { useState, useEffect, useRef } from 'react'
import { getTitle } from '../../../utils/anilistSearch'
import { fetchMangaUpdates, MU_UNAVAILABLE } from '../../../utils/mangaUpdates'
import { C, FONT } from '../theme'
import { RetryIcon } from '../StatusNotes'
import { readHiddenLedgers, setLedgerHidden, ledgerDate } from './infoUtils'
import { forgetLatest } from '../chaptersBehind'
import { tinyLabel, shimmerBg } from './styleBits'
import Section from '../../../components/info/Section'
import { look } from '../look'

function LedgerTile({ label, rune, value, sub, color = C.text }) {
  return (
    <div style={{ padding: '14px 16px', borderRadius: 12, background: 'rgba(26,18,14,0.6)', border: '1px solid rgba(255,255,255,0.07)', minWidth: 0 }}>
      <div style={{ ...tinyLabel, display: 'flex', gap: 6 }}>
        <span aria-hidden="true" style={{ color: C.gold }}>{rune}</span>{label}
      </div>
      <div style={{ fontSize: 14, color, fontWeight: 600, overflowWrap: 'anywhere' }}>{value}</div>
      {sub && <div style={{ fontSize: 'max(11px, var(--fs-min))', color: C.textDim, marginTop: 3 }}>{sub}</div>}
    </div>
  )
}

// ── Release Ledger (MangaUpdates) ─────────────────────────────────────────────
// Publishers, English licence, scanlation status and the latest releases,
// which AniList doesn't track. Loads after the page; hidden when MangaUpdates
// has no confident match, or when the reader says the match is the wrong
// series (remembered per AniList id on this device). When MangaUpdates
// can't be reached, a one-line notice offers a retry.
export default function ReleaseLedger({ media, isCompact }) {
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

  const smallBtn = {
    fontFamily: FONT.display, fontSize: 'max(10px, var(--fs-min))', fontWeight: 600, letterSpacing: 'min(0.16em, var(--ls-max))',
    color: C.textMuted, background: 'transparent', border: '1px solid rgba(255,255,255,0.12)',
    borderRadius: 999, padding: '0 14px', minHeight: isCompact ? 44 : 32, cursor: 'pointer',
    display: 'inline-flex', alignItems: 'center', gap: 6, whiteSpace: 'nowrap',
  }
  const noteLine = { display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap', fontFamily: FONT.story, fontStyle: 'italic', fontSize: 15, color: C.textDim }

  if (hidden) {
    return (
      <div style={noteLine}>
        <span>The MangaUpdates ledger is hidden for this title.</span>
        <button ref={showAgain} type="button" onClick={unhide} style={smallBtn}>SHOW IT AGAIN</button>
      </div>
    )
  }

  const loading = state.loading || state.id !== media.id
  const m = loading ? null : state.match

  if (m === MU_UNAVAILABLE) {
    if (offline) return null
    return (
      <div role="status" style={noteLine}>
        <span>MangaUpdates unavailable</span>
        <button type="button" onClick={retry} style={{ ...smallBtn, color: C.primary, borderColor: `${C.primary}55` }}>
          <RetryIcon size={12} />
          RETRY
        </button>
      </div>
    )
  }

  if (loading) {
    return (
      <Section look={look} title="Release ledger" rune="ᚲ" right="From MangaUpdates">
        <div style={{ display: 'grid', gridTemplateColumns: `repeat(auto-fill, minmax(${isCompact ? 140 : 168}px, 1fr))`, gap: 10 }}>
          {Array.from({ length: isCompact ? 4 : 6 }).map((_, i) => <div key={i} style={{ height: 66, borderRadius: 12, ...shimmerBg }} />)}
        </div>
      </Section>
    )
  }
  if (!m) return null

  const original = m.publishers.filter(p => p.type === 'Original')
  const english  = m.publishers.filter(p => p.type === 'English')
  const tiles = [
    m.latestChapter && { label: 'Latest Chapter', rune: 'ᚾ', value: `Ch. ${m.latestChapter}` },
    { label: 'Scanlation', rune: 'ᛊ', value: m.completed ? 'Complete' : 'Ongoing', color: m.completed ? C.green : C.primary },
    { label: 'English Licence', rune: 'ᛚ', value: m.licensed ? 'Licensed' : 'Not licensed', color: m.licensed ? C.green : C.textMuted },
    m.rating != null && { label: 'MU Rating', rune: 'ᛏ', value: `${Number(m.rating).toFixed(2)} / 10`, sub: m.votes ? `${m.votes.toLocaleString()} votes` : null },
    m.rank && { label: 'Rank This Year', rune: 'ᚠ', value: `#${m.rank.toLocaleString()}` },
    m.lists.reading > 0 && { label: 'Reading Lists', rune: 'ᚱ', value: m.lists.reading.toLocaleString(), sub: m.lists.wish ? `${m.lists.wish.toLocaleString()} wish-listed` : null },
  ].filter(Boolean)

  const pill = (text, color) => (
    <span key={text} style={{ fontSize: 'max(11.5px, var(--fs-min))', color, padding: '4px 11px', borderRadius: 999, border: `1px solid ${color}44`, background: 'rgba(26,18,14,0.6)' }}>{text}</span>
  )

  // Which MangaUpdates series this is, so a wrong match is easy to spot
  const matchedLabel = `${m.title || 'Unknown title'}${m.year ? ` (${m.year})` : ''}`

  return (
    <Section look={look} title="Release ledger" rune="ᚲ" right="From MangaUpdates">
      <div style={{ display: 'flex', flexDirection: 'column', gap: 26 }}>
        <div style={{ marginTop: -10, fontSize: 13, color: C.textDim, overflowWrap: 'anywhere' }}>
          <span style={{ fontFamily: FONT.display, fontSize: 'max(10px, var(--fs-min))', letterSpacing: 'min(0.2em, var(--ls-max))', color: C.textMuted, marginRight: 8 }}>MATCHED:</span>
          {m.url ? (
            <a href={m.url} target="_blank" rel="noopener noreferrer" style={{ color: C.gold, textDecoration: 'underline', textDecorationColor: `${C.gold}66`, textUnderlineOffset: 3, fontFamily: FONT.story, fontStyle: 'italic', fontSize: 16 }}>
              {matchedLabel}
            </a>
          ) : (
            <span style={{ color: C.textMuted, fontFamily: FONT.story, fontStyle: 'italic', fontSize: 16 }}>{matchedLabel}</span>
          )}
          <button type="button" onClick={hide} style={{ ...smallBtn, marginLeft: 12, verticalAlign: 'middle' }}
            aria-label={`Not this series: hide the MangaUpdates ledger for ${getTitle(media)}`}>
            NOT THIS SERIES
          </button>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: `repeat(auto-fill, minmax(${isCompact ? 140 : 168}px, 1fr))`, gap: 10 }}>
          {tiles.map(t => <LedgerTile key={t.label} {...t} />)}
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: isCompact ? '1fr' : 'minmax(0,1fr) minmax(0,1.2fr)', gap: isCompact ? 22 : 28 }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 20, minWidth: 0 }}>
            {m.status.length > 0 && (
              <div>
                <div style={{ ...tinyLabel, marginBottom: 10 }}>ᛊ Release Status</div>
                <ul style={{ margin: 0, padding: 0, listStyle: 'none', display: 'flex', flexDirection: 'column', gap: 5 }}>
                  {m.status.map(line => (
                    <li key={line} style={{ fontFamily: FONT.story, fontStyle: 'italic', fontSize: 15.5, color: C.textMuted, overflowWrap: 'anywhere' }}>{line}</li>
                  ))}
                </ul>
              </div>
            )}
            {m.anime && (
              <div>
                <div style={{ ...tinyLabel, marginBottom: 8 }}>ᚨ Anime Adapts</div>
                <div style={{ fontSize: 13, color: C.textMuted, overflowWrap: 'anywhere' }}>
                  {[m.anime.start && `From ${m.anime.start}`, m.anime.end && `to ${m.anime.end}`].filter(Boolean).join(' ')}
                </div>
              </div>
            )}
            {(original.length > 0 || english.length > 0) && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                {original.length > 0 && (
                  <div>
                    <div style={{ ...tinyLabel, marginBottom: 8 }}>ᚢ Original Publishers</div>
                    <div style={{ display: 'flex', gap: 7, flexWrap: 'wrap' }}>{original.map(p => pill(p.name, C.gold))}</div>
                  </div>
                )}
                {english.length > 0 && (
                  <div>
                    <div style={{ ...tinyLabel, marginBottom: 8 }}>ᛖ English Publishers</div>
                    <div style={{ display: 'flex', gap: 7, flexWrap: 'wrap' }}>{english.map(p => pill(p.name, C.aurora))}</div>
                  </div>
                )}
              </div>
            )}
          </div>

          {m.releases.length > 0 && (
            <div style={{ minWidth: 0 }}>
              <div style={{ ...tinyLabel, marginBottom: 10 }}>ᚾ Latest Releases</div>
              <div style={{ padding: '6px 0', borderRadius: 12, border: '1px solid rgba(255,255,255,0.07)', background: 'rgba(26,18,14,0.6)' }}>
                <ul style={{ margin: 0, padding: 0, listStyle: 'none' }}>
                  {m.releases.map((r, i) => (
                    <li key={`${r.chapter}-${r.date}-${i}`} style={{ display: 'grid', gridTemplateColumns: 'minmax(0,auto) minmax(0,1fr) auto', alignItems: 'baseline', gap: isCompact ? 10 : 14, padding: isCompact ? '11px 14px' : '11px 18px', borderTop: i ? '1px solid rgba(255,255,255,0.06)' : 'none' }}>
                      <span style={{ fontFamily: FONT.display, fontSize: 12.5, letterSpacing: '0.08em', color: C.primary, overflowWrap: 'anywhere' }}>
                        {r.volume ? `Vol. ${r.volume} ` : ''}{r.chapter ? `Ch. ${r.chapter}` : '—'}
                      </span>
                      <span style={{ fontSize: 12.5, color: C.textMuted, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={r.groups.join(', ')}>
                        {r.groups.join(', ') || 'Unknown group'}
                      </span>
                      <span style={{ fontSize: 'max(11.5px, var(--fs-min))', color: C.textDim, whiteSpace: 'nowrap' }}>{ledgerDate(r.date)}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          )}
        </div>

        {m.url && (
          <div style={{ display: 'flex', alignItems: 'center', gap: 14, flexWrap: 'wrap' }}>
            <a href={m.url} target="_blank" rel="noopener noreferrer"
              style={{ fontSize: 'max(11.5px, var(--fs-min))', fontWeight: 600, letterSpacing: '0.1em', color: C.gold, padding: '0 16px', minHeight: isCompact ? 44 : 36, display: 'inline-flex', alignItems: 'center', gap: 8, borderRadius: 999, border: `1px solid ${C.borderGold}`, background: C.goldSoft, fontFamily: FONT.display, textDecoration: 'none' }}>
              OPEN ON MANGAUPDATES
              <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M7 17L17 7M9 7h8v8" /></svg>
            </a>
            {m.lastUpdated && <span style={{ fontSize: 'max(11px, var(--fs-min))', color: C.textDim }}>Updated {ledgerDate(m.lastUpdated)}</span>}
          </div>
        )}
      </div>
    </Section>
  )
}
