// Small helpers shared by Alfheim's newer pages (Character, Person,
// Rankings, the Dashboard spotlight, Browse shelves, Search people).
// Plain functions only, so the .jsx files can keep exporting components.
import { safeHttpUrl } from '../../utils/safeUrl'

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
const DAY_MS = 24 * 60 * 60 * 1000

export const FORMAT_LABEL = {
  TV: 'TV', TV_SHORT: 'TV Short', MOVIE: 'Movie', SPECIAL: 'Special', OVA: 'OVA', ONA: 'ONA', MUSIC: 'Music',
  MANGA: 'Manga', NOVEL: 'Novel', ONE_SHOT: 'One-shot',
}

export const ROLE_LABEL = { MAIN: 'Main', SUPPORTING: 'Supporting', BACKGROUND: 'Background' }

export const titleOf = m => m?.title?.english || m?.title?.romaji || m?.title?.native || 'Untitled'
export const yearOf = m => m?.seasonYear || m?.startDate?.year || null
export const scoreOf = m => (m?.averageScore > 0 ? (m.averageScore / 10).toFixed(1) : null)

/** The current AniList season (WINTER = Jan–Mar …) and year. */
export function currentSeason(date = new Date()) {
  const m = date.getMonth()
  return { year: date.getFullYear(), season: m < 3 ? 'WINTER' : m < 6 ? 'SPRING' : m < 9 ? 'SUMMER' : 'FALL' }
}

export const seasonLabel = (season, year) =>
  season ? `${season.charAt(0)}${season.slice(1).toLowerCase()}${year ? ` ${year}` : ''}` : (year ? String(year) : '')

/** "5 Dec 2000", "Dec 2000", "5 Dec" (no year), or '' */
export function fuzzyDateText(d) {
  if (!d) return ''
  const { year, month, day } = d
  if (!month && !year) return ''
  if (!month) return String(year)
  return [day || '', MONTHS[month - 1], year || ''].filter(Boolean).join(' ')
}

/** "in 3 days" / "in 5h" / "tomorrow" / "today" for a time in ms. */
export function untilText(at, now = Date.now()) {
  const ms = at - now
  if (ms <= 0) return 'out now'
  const h = Math.round(ms / 3600000)
  if (h < 24) return `in ${Math.max(1, h)}h`
  const d = Math.round(ms / DAY_MS)
  if (d === 1) return 'tomorrow'
  if (d < 60) return `in ${d} days`
  const mo = Math.round(d / 30.4)
  return `in ${mo} months`
}

/**
 * When an upcoming title starts: an exact countdown when AniList knows the
 * day ("in 12 days"), else the season or month it's planned for
 * ("Spring 2027", "Mar 2027"), else the year, else "TBA".
 */
export function comingText(m, now = Date.now()) {
  if (m?.nextAiringEpisode?.airingAt) return untilText(m.nextAiringEpisode.airingAt * 1000, now)
  const d = m?.startDate
  if (d?.year && d.month && d.day) {
    const at = new Date(d.year, d.month - 1, d.day).getTime()
    const today = new Date(now); today.setHours(0, 0, 0, 0)
    const days = Math.round((at - today.getTime()) / DAY_MS)
    if (days <= 0) return 'out now'
    if (days === 1) return 'tomorrow'
    if (days < 60) return `in ${days} days`
    return `${MONTHS[d.month - 1]} ${d.year}`
  }
  if (m?.season && m?.seasonYear) return seasonLabel(m.season, m.seasonYear)
  if (d?.year && d.month) return `${MONTHS[d.month - 1]} ${d.year}`
  if (d?.year) return String(d.year)
  return 'TBA'
}

/** Compact counts: 1234 → "1.2K", 1234567 → "1.2M". */
export function compactNumber(n) {
  if (!n) return '0'
  if (n >= 1e6) return `${(n / 1e6).toFixed(n >= 1e7 ? 0 : 1)}M`
  if (n >= 1e3) return `${(n / 1e3).toFixed(n >= 1e4 ? 0 : 1)}K`
  return String(n)
}

/** Only http(s) links leave the app; anything else is dropped. */
export const safeLink = url => safeHttpUrl(url)

/**
 * The episode list for the Info page: AniList's airing schedule (what aired
 * and when, what's next) joined with the streaming episodes (titles,
 * thumbnails, links). Sorted by episode number. Each row:
 * { episode, airingAt (ms) | null, aired, next, title, thumbnail, url, site }
 */
export function buildEpisodes({ schedule = [], streaming = [], now = Date.now() }) {
  const byEp = new Map()
  const row = ep => {
    if (!byEp.has(ep)) byEp.set(ep, { episode: ep, airingAt: null, aired: null, next: false, title: '', thumbnail: null, url: null, site: '' })
    return byEp.get(ep)
  }
  for (const s of schedule) {
    if (!s || !(s.episode > 0)) continue
    const r = row(s.episode)
    r.airingAt = s.airingAt ? s.airingAt * 1000 : null
    r.aired = r.airingAt ? r.airingAt <= now : null
  }
  let unnumbered = 0
  for (const s of streaming) {
    if (!s) continue
    const m = /episode\s*(\d+)/i.exec(s.title || '') || /^(\d+)\b/.exec(s.title || '')
    const ep = m ? Number(m[1]) : null
    if (!ep) { unnumbered++; continue }
    const r = row(ep)
    if (r.title) continue // the first source wins
    r.title = String(s.title || '').replace(/^\s*episode\s*\d+\s*[-–:.]?\s*/i, '').trim()
    r.thumbnail = safeLink(s.thumbnail)
    r.url = safeLink(s.url)
    r.site = s.site || ''
    if (r.aired == null) r.aired = true // a streaming episode is out
  }
  const rows = [...byEp.values()].sort((a, b) => a.episode - b.episode)
  const next = rows.find(r => r.aired === false)
  if (next) next.next = true
  return { rows, unnumbered }
}
