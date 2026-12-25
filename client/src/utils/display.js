// Small display helpers shared by every realm: relative dates, one rating
// colour scale, and poster srcsets that only load big files on sharp screens.

// ── Relative dates ───────────────────────────────────────────────────────────
const rtf = typeof Intl !== 'undefined' && Intl.RelativeTimeFormat
  ? new Intl.RelativeTimeFormat(undefined, { numeric: 'auto' })
  : null
const STEPS = [
  ['year', 365 * 24 * 3600], ['month', 30 * 24 * 3600], ['week', 7 * 24 * 3600],
  ['day', 24 * 3600], ['hour', 3600], ['minute', 60],
]

/** "3 days ago", "yesterday", "in 2 weeks", "just now". '' for no date. */
export function relativeTime(date, now = Date.now()) {
  if (!date) return ''
  const t = new Date(date).getTime()
  if (Number.isNaN(t)) return ''
  const secs = Math.round((t - now) / 1000)
  if (Math.abs(secs) < 60) return 'just now'
  for (const [unit, size] of STEPS) {
    if (Math.abs(secs) >= size || unit === 'minute') {
      const n = Math.round(secs / size)
      return rtf ? rtf.format(n, unit) : `${Math.abs(n)} ${unit}${Math.abs(n) === 1 ? '' : 's'} ${n < 0 ? 'ago' : 'from now'}`
    }
  }
  return ''
}

/**
 * A date-only value (when a title was started or finished) as that calendar
 * day here. They are stored as midnight UTC, which west of Greenwich is
 * still the day before. null for no date.
 */
export function calendarDate(date) {
  if (!date) return null
  const d = new Date(date)
  return Number.isNaN(d.getTime()) ? null : new Date(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate())
}

/** The full date for a tooltip: "16 December 2026". */
export function fullDate(date) {
  if (!date) return ''
  const d = new Date(date)
  return Number.isNaN(d.getTime()) ? '' : d.toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' })
}

// ── Ratings ──────────────────────────────────────────────────────────────────
// One scale for every realm, on a /10 score. Readable on the dark realms.
const RATING_TIERS = [
  { min: 9, color: '#F3C969', label: 'Masterpiece' },
  { min: 8, color: '#6EE7A8', label: 'Great' },
  { min: 7, color: '#7CC4FF', label: 'Good' },
  { min: 5, color: '#D6C3A3', label: 'Fine' },
  { min: 0, color: '#FF8A8A', label: 'Poor' },
]

/** The colour for a /10 rating, or null when there is none. */
export function ratingColor(rating) {
  if (rating == null || rating === '' || Number.isNaN(Number(rating))) return null
  const r = Number(rating)
  return (RATING_TIERS.find(t => r >= t.min) || RATING_TIERS[RATING_TIERS.length - 1]).color
}

/** The tier name for a /10 rating ("Great"), or ''. */
export function ratingLabel(rating) {
  if (rating == null || rating === '' || Number.isNaN(Number(rating))) return ''
  const r = Number(rating)
  return (RATING_TIERS.find(t => r >= t.min) || RATING_TIERS[RATING_TIERS.length - 1]).label
}

// ── Poster srcsets ───────────────────────────────────────────────────────────
// Phones and ordinary screens keep the small file; only high-density
// screens fetch the bigger one. `sizes` is the poster's rendered width.

/** For an AniList `coverImage` object from the API. */
export function anilistPosterProps(coverImage, sizes = '180px') {
  if (!coverImage) return { src: '' }
  const { medium, large, extraLarge } = coverImage
  const src = large || extraLarge || medium || ''
  const set = [medium && `${medium} 100w`, large && `${large} 230w`, extraLarge && `${extraLarge} 460w`].filter(Boolean)
  return set.length > 1 ? { src, srcSet: set.join(', '), sizes } : { src }
}

// A cover saved with a list entry is AniList's extraLarge (/cover/large/);
// the smaller files differ only by folder.
const ANILIST_STORED = /^(https:\/\/s4\.anilist\.co\/file\/anilistcdn\/media\/(?:anime|manga)\/cover\/)large\//

/** For a stored AniList cover URL (list entries, Top 10). */
export function storedAnilistPosterProps(url, sizes = '180px') {
  if (!url || !ANILIST_STORED.test(url)) return { src: url || '' }
  const medium = url.replace(ANILIST_STORED, '$1medium/')
  const small = url.replace(ANILIST_STORED, '$1small/')
  return {
    src: medium,
    srcSet: `${small} 100w, ${medium} 230w, ${url} 460w`,
    sizes,
    // If a smaller file is missing, fall back to the stored one.
    onError: e => { if (e.currentTarget.src !== url) { e.currentTarget.removeAttribute('srcset'); e.currentTarget.src = url } },
  }
}

const TMDB = 'https://image.tmdb.org/t/p'
const TMDB_PATH = /^https:\/\/image\.tmdb\.org\/t\/p\/(?:w\d+|original)(\/.+)$/

/** For a TMDB poster path ("/abc.jpg") or a full TMDB poster URL. */
export function tmdbPosterProps(pathOrUrl, sizes = '180px') {
  if (!pathOrUrl) return { src: '' }
  let path = pathOrUrl
  if (/^https?:/.test(pathOrUrl)) {
    const m = pathOrUrl.match(TMDB_PATH)
    if (!m) return { src: pathOrUrl }
    path = m[1]
  }
  return {
    src: `${TMDB}/w342${path}`,
    srcSet: `${TMDB}/w185${path} 185w, ${TMDB}/w342${path} 342w, ${TMDB}/w500${path} 500w`,
    sizes,
  }
}

/** Style of a layer that fades in, such as a card's glow on hover. Hidden
    rather than only clear when off: hundreds of clear layers slow scrolling. */
export const fade = (on, time = '.3s') => ({
  opacity: on ? 1 : 0, visibility: on ? 'visible' : 'hidden', transition: `opacity ${time}, visibility ${time}`,
})

/** "Drama, Action and Comedy" */
export const listed = xs => (xs.length < 2 ? xs[0] || '' : `${xs.slice(0, -1).join(', ')} and ${xs.at(-1)}`)
