// Search before anything is asked: your last searches, what's trending, and
// a way into the Archive by genre
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import Rail from '../Rail'
import { archiveHref } from '../archive/archiveModel'

const TRENDING = { tab: 'trending', type: 'all', genre: '', year: '' }

export default function SearchStart({ realm, C, glass, source, Card, RuneStone, recents, onPick, isCompact }) {
  const [items, setItems] = useState(null) // null while loading, false when it failed
  const [attempt, setAttempt] = useState(0)
  useEffect(() => {
    let live = true
    source.loadPage(TRENDING, null).then(r => { if (live) setItems(r.items.slice(0, 20)) }).catch(() => { if (live) setItems(false) })
    return () => { live = false }
  }, [source, attempt])
  const heading = (rune, text) => <h2><RuneStone rune={rune} color={C.gold} size={isCompact ? 26 : 30} />{text}</h2>

  return (
    <div className="se-start">
      {recents.recent.length > 0 && (
        <section aria-label="Your last searches">
          <div className="se-h">{heading('ᚱ', 'Your last searches')}<button type="button" className="yf-btn" onClick={recents.clear}>Clear</button></div>
          <ul className="se-recent">
            {recents.recent.map(q => (
              <li key={q}>
                <button type="button" onClick={() => onPick(q)}>{q}</button>
                <button type="button" aria-label={`Forget “${q}”`} onClick={() => recents.forget(q)}><svg className="yf-i" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 7l10 10M17 7L7 17" /></svg></button>
              </li>
            ))}
          </ul>
        </section>
      )}
      <section aria-label="Trending now">
        <div className="se-h">{heading('ᚦ', 'Trending now')}<Link className="yf-btn" to={archiveHref(realm, { tab: 'trending' })}>See all</Link></div>
        {items === false ? (
          <p className="se-lost">Couldn’t load what’s trending. <button type="button" className="yf-btn" onClick={() => { setItems(null); setAttempt(a => a + 1) }}>Retry</button></p>
        ) : (
          <Rail bleed label="Trending now" colors={{ C, glass }} style={{ gap: isCompact ? 10 : 18, paddingTop: 10 }}>
            {items ? items.map(i => <div key={i.key} className="se-tile"><Card item={i} isCompact={isCompact} /></div>)
              : Array.from({ length: 10 }, (_, i) => <div key={i} className="se-tile ar-skel" aria-hidden="true"><i /><b /><s /></div>)}
          </Rail>
        )}
      </section>
      <section aria-label="Explore by genre">
        <div className="se-h">{heading('ᚷ', 'Explore by genre')}</div>
        <div className="se-genres">{source.genresFor('all').map(g => <Link key={g.value} to={archiveHref(realm, { genre: g.value })}>{g.label}</Link>)}</div>
      </section>
    </div>
  )
}
