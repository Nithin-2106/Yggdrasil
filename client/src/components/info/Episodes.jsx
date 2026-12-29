// A title's episodes. The overview shows the next few from the one you're up
// to; the Episodes tab shows them all. The shield at the end of a row marks
// everything up to it as watched, or takes you back to before it.
import { useState } from 'react'
import { Card, SeeAll } from './Carving'

const FEW = 3, LONG = 150

function Shield({ watched, n, onClick }) {
  return (
    <button type="button" className="ip-tick" aria-pressed={watched} aria-label={`${watched ? 'Watched' : 'Mark watched'}: episode ${n}`} onClick={onClick}>
      <svg viewBox="0 0 44 44" aria-hidden="true">
        <circle className="is-rim" cx="22" cy="22" r="18" /><path className="is-plank" d="M22 4V40M4 22H40M9.3 9.3L34.7 34.7M34.7 9.3L9.3 34.7" />
        <circle className="is-rim" cx="22" cy="22" r="10.5" /><path className="is-mark" d="M17.5 22.5l3.2 3.2 6-7" />
      </svg>
    </button>
  )
}

function Row({ ep, full, watched, next, onMark }) {
  const [open, setOpen] = useState(false)
  const long = ep.text?.length > LONG
  const line = [next && <em key="n">Up next</em>, ep.when, ep.length, ep.score && `★\u00a0${ep.score}`].filter(Boolean)
  return (
    <li className={next ? 'is-next' : ep.out ? undefined : 'is-ahead'}>
      <span className="ip-still" aria-hidden="true">{ep.image ? <img src={ep.image} alt="" loading="lazy" decoding="async" referrerPolicy="no-referrer" /> : ep.n}</span>
      <div>
        <h3>{ep.name && ep.name !== `Episode ${ep.n}` ? `${ep.n}. ${ep.name}` : `Episode ${ep.n}`}</h3>
        <small>
          {line.length ? line.map((l, i) => <span key={i}>{i > 0 && ' · '}{l}</span>) : watched && 'Watched'}
          {ep.link && <>{(line.length > 0 || watched) && <span className="ip-dot"> · </span>}<a href={ep.link.url} target="_blank" rel="noopener noreferrer" aria-label={`Watch episode ${ep.n} on ${ep.link.site || 'the streaming site'} (opens a new tab)`}>Watch on {ep.link.site || 'site'}</a></>}
        </small>
      </div>
      {ep.out && onMark ? <Shield watched={watched} n={ep.n} onClick={() => onMark(ep.n, watched)} /> : onMark && <span className="ip-tick-none" />}
      {full && ep.text && <p className={long && !open ? 'is-cut' : undefined}>{ep.text}</p>}
      {full && long && <button type="button" className="ip-more" aria-expanded={open} aria-label={`${open ? 'Show less' : 'Read more'} about episode ${ep.n}`} onClick={() => setOpen(o => !o)}>{open ? 'Show less' : 'Read more'}</button>}
    </li>
  )
}

/**
 * list    [{ n, name, image, when, length, score, text, out, link: { url, site } }], or null while it loads
 * upTo    how many you've watched (Infinity: all that are out); tracking: it's in your list; here: your next one is among these
 * onMark  (n, watched) when a shield is pressed; none for episodes that can't be counted
 * count   all of the title's episodes; picker: the season to show; note, error: words and a retry
 */
export default function Episodes({ look, full, onAll, list, upTo, tracking, here = true, onMark, count, picker, note, error }) {
  let shown = list || []
  const at = shown.findIndex(e => e.n > upTo)
  const next = tracking && here && at >= 0 && shown[at].out ? shown[at].n : null
  if (!full) {
    // Something coming up is worth showing even with nothing left to watch
    const from = at < 0 ? (tracking ? shown.length - FEW : 0) : at
    shown = shown.slice(Math.max(0, Math.min(from, shown.length - FEW))).slice(0, FEW)
  }
  return (
    <Card look={look} title="Episodes" rune="ᛖ" end={full ? picker : onAll && <SeeAll what="Episodes" count={count} onClick={onAll} />}>
      {error ? <div role="alert"><p className="ip-note">{error.text}</p><button type="button" className="ip-btn" onClick={error.retry}>Try again</button></div>
        : !list ? <div className="ip-waits" role="status" aria-label="Loading episodes">{[0, 1, 2].map(i => <span key={i} className="ip-wait" style={{ height: 72 }} />)}</div>
          : !list.length ? <p className="ip-note">No episodes are listed for this season yet.</p>
            : <ol className={`ip-eps${onMark ? '' : ' is-plain'}`}>{shown.map(e => <Row key={e.n} ep={e} full={full} watched={e.out && e.n <= upTo} next={e.n === next} onMark={onMark} />)}</ol>}
      {full && note && <p className="ip-foot">{note}</p>}
    </Card>
  )
}
