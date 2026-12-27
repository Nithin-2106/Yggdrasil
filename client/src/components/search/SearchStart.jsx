// Search before anything is asked: what's trending, and a way into the
// Archive by genre
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import Rail from '../Rail'
import { Card } from '../info/Carving'
import { archiveHref } from '../archive/archiveModel'

const TRENDING = { tab: 'trending', type: 'all', genre: '', year: '' }

export default function SearchStart({ realm, look, source, tile }) {
  const [items, setItems] = useState(null) // null while loading, false when it failed
  const [attempt, setAttempt] = useState(0)
  useEffect(() => {
    let live = true
    source.loadPage(TRENDING, null).then(r => { if (live) setItems(r.items.slice(0, 20)) }).catch(() => { if (live) setItems(false) })
    return () => { live = false }
  }, [source, attempt])

  return (
    <div className="se-start">
      <Card look={look} title="Trending now" rune="ᚦ" end={<Link className="ip-link" to={archiveHref(realm, { tab: 'trending' })} aria-label="See all: trending now">See all</Link>}>
        {items === false ? (
          <p className="se-lost">Couldn’t load what’s trending. <button type="button" className="ip-link" onClick={() => { setItems(null); setAttempt(a => a + 1) }}>Try again</button></p>
        ) : (
          <Rail label="Trending now" colors={look} style={{ gap: 14, paddingTop: 4, paddingBottom: 4 }}>
            {items ? items.map(i => <div key={i.key} className="se-cell">{tile(i)}</div>)
              : Array.from({ length: 10 }, (_, i) => <div key={i} className="se-cell ar-skel" aria-hidden="true"><i /><b /><s /></div>)}
          </Rail>
        )}
      </Card>
      <Card look={look} title="Explore by genre" rune="ᚷ">
        <ul className="se-genres">{source.genresFor('all').map(g => <li key={g.value}><Link to={archiveHref(realm, { genre: g.value })}>{g.label}</Link></li>)}</ul>
      </Card>
    </div>
  )
}
