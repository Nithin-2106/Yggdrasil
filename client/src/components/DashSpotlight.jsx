// The Dashboard spotlight: a sliding banner of five trending titles,
// the same in every realm (only the colours, from the realm's theme, differ).
// Slides are { id, title, rank, to, art (a wide picture, or ''), poster, score,
// meta: [], genres: [], synopsis }.
//
// How it turns, by itself and by hand: useCarousel.js. The banner has a fixed
// height and every line in it is clamped (DashSpotlight.css), so nothing moves
// from one slide to the next. On a phone the picture fills it, with the poster
// and the words along its foot and the arrows in its corner.
import { Link } from 'react-router-dom'
import { useCarousel } from './useCarousel'
import './DashSpotlight.css'

// '#F2CF7E' -> '242, 207, 126'
function rgbOf(hex) {
  const h = String(hex || '').replace('#', '')
  const full = h.length === 3 ? h.split('').map(c => c + c).join('') : h
  const n = parseInt(full.slice(0, 6), 16)
  if (Number.isNaN(n)) return '255, 255, 255'
  return `${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}`
}

// The realm's palette as the custom properties DashSpotlight.css reads
function heroVars(C) {
  return {
    '--hero-gold': rgbOf(C.gold),
    '--hero-bg': rgbOf(C.bg),
    '--hero-text': C.text,
    '--hero-muted': C.textMuted,
    '--hero-surface': C.surface,
  }
}

function Chevron({ dir }) {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={dir < 0 ? 'M15 5l-7 7 7 7' : 'M9 5l7 7-7 7'} />
    </svg>
  )
}

/** The banner's place while its data loads: same size, so nothing jumps. */
export function SpotlightSkeleton({ theme }) {
  return <div className="ygg-hero ygg-hero-skeleton" aria-hidden="true" style={heroVars(theme)} />
}

// A film and a series can share a TMDB id
const slideKey = s => `${s.kind || ''}:${s.id}`

export default function DashSpotlight({ theme, slides, label }) {
  const count = slides.length
  const { i, dir, go, pick, paused, props } = useCarousel(count)
  if (!count) return null
  const m = slides[i]

  return (
    <section
      className="ygg-hero"
      style={{ ...heroVars(theme), '--dir': dir }}
      aria-roledescription="carousel"
      aria-label={label}
      {...props}
    >
      <div className="ygg-hero-bg" aria-hidden="true" key={`bg-${slideKey(m)}`}>
        {m.art && <img src={m.art} alt="" fetchPriority="high" draggable="false" />}
      </div>
      <div className="ygg-hero-shade" aria-hidden="true" />
      {/* Said when the title changes by hand, not as they turn by themselves */}
      <p className="ip-sr" aria-live="polite">{paused ? `${i + 1} of ${count}: ${m.title}` : ''}</p>

      <div
        className="ygg-hero-body"
        role="group"
        aria-roledescription="slide"
        aria-label={`${i + 1} of ${count}: ${m.title}`}
        key={slideKey(m)}
      >
        <Link to={m.to} className="ygg-hero-poster" tabIndex={-1} aria-hidden="true" data-no-preview="">
          {m.poster && <img src={m.poster} alt="" draggable="false" />}
        </Link>
        <div className="ygg-hero-text">
          <div className="ygg-hero-eyebrow">#{m.rank} trending</div>
          <h2 className="ygg-hero-title" title={m.title}><Link to={m.to} data-no-preview="">{m.title}</Link></h2>
          <div className="ygg-hero-meta">
            {m.score && <span className="ygg-hero-score">★ {m.score}</span>}
            {m.meta.map((x, n) => <span key={n}>{m.score || n > 0 ? '· ' : ''}{x}</span>)}
          </div>
          <div className="ygg-hero-genres">
            {m.genres.map(g => <span key={g} className="ygg-hero-genre">{g}</span>)}
          </div>
        </div>
        <p className="ygg-hero-syn">{m.synopsis}</p>
      </div>

      {count > 1 && (
        <div className="ygg-hero-ctrl">
          <button type="button" onClick={() => go(-1)} aria-label="Previous title"><Chevron dir={-1} /></button>
          <div className="ygg-hero-dots" role="group" aria-label="Choose a title">
            {slides.map((s, n) => (
              <button key={slideKey(s)} type="button" className="ygg-hero-dot" onClick={() => pick(n)} aria-current={n === i ? 'true' : undefined} aria-label={`Show ${s.title}`}>
                <span aria-hidden="true" />
              </button>
            ))}
          </div>
          <span className="ygg-hero-count" aria-hidden="true">{i + 1} / {count}</span>
          <button type="button" onClick={() => go(1)} aria-label="Next title"><Chevron dir={1} /></button>
        </div>
      )}
    </section>
  )
}
