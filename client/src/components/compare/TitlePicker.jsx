// The field that adds a title to the comparison: type, and the likeliest
// matches drop down (the Search page's finder and order, first page only)
import { useEffect, useId, useRef, useState } from 'react'
import { rankLikely } from '../../utils/searchRank'

const SHOW = 8
// AniList sends cover sizes, TMDB a path
const thumb = ({ raw }) => raw.coverImage?.medium || raw.coverImage?.large || (raw.poster_path ? `https://image.tmdb.org/t/p/w92${raw.poster_path}` : '')
const Glass = () => <svg className="yf-i" viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.500" cy="10.500" r="6.500" /><path d="M15.500 15.500L21 21" /></svg>

/** find: a finder's; taken: Set of "kind:id" already compared; owned: Set of those in your list */
export default function TitlePicker({ find, adult, taken, owned, onPick, label }) {
  const [q, setQ] = useState('')
  const [found, setFound] = useState({ q: '', items: null, failed: false })
  const id = useId(), box = useRef(null)
  const term = q.trim()

  useEffect(() => {
    if (term.length < 2) return undefined
    let live = true
    const timer = setTimeout(() => {
      find(term, { adult, quick: true })
        .then(r => { if (live) setFound({ q: term, items: r.items, failed: false }) })
        .catch(() => { if (live) setFound({ q: term, items: null, failed: true }) })
    }, 350)
    return () => { live = false; clearTimeout(timer) }
  }, [term, adult, find])

  const keyOf = i => `${i.kind || 'tv'}:${i.id}`
  const ready = found.q === term
  const shown = ready && found.items ? rankLikely(term, found.items, { owned: i => owned.has(keyOf(i)) }).slice(0, SHOW).map(r => r.item) : []
  const pick = i => { onPick({ id: String(i.id), kind: i.kind || 'tv' }); setQ('') }

  return (
    <div className="cp-pick" ref={box} onKeyDown={e => { if (e.key === 'Escape' && q) { e.stopPropagation(); setQ('') } }}>
      <label htmlFor={id}>{label}</label>
      <div className="cp-field">
        <Glass />
        <input id={id} type="search" value={q} onChange={e => setQ(e.target.value)} placeholder="Type a title" autoComplete="off" />
      </div>
      {term.length >= 2 && (
        <div className="cp-found">
          <p role="status">{!ready ? 'Searching…' : found.failed ? 'Search didn’t answer. Try again in a moment.' : !shown.length ? 'Nothing by that name.' : <span className="cp-sr">{shown.length} titles found</span>}</p>
          {shown.length > 0 && (
            <ul>
              {shown.map(i => {
                const have = taken.has(keyOf(i))
                return (
                  <li key={i.key}>
                    <button type="button" disabled={have} onClick={() => pick(i)}>
                      {thumb(i) ? <img src={thumb(i)} alt="" /> : <span className="cp-blank" />}
                      <span><b>{i.title}</b><small>{[i.type, i.year, have ? 'already here' : owned.has(keyOf(i)) ? 'in your list' : ''].filter(Boolean).join(' · ')}</small></span>
                    </button>
                  </li>
                )
              })}
            </ul>
          )}
        </div>
      )}
    </div>
  )
}
