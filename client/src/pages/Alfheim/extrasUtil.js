// Small helpers shared by Alfheim's newer pages (Character, Person,
// the Dashboard spotlight).
// Plain functions only, so the .jsx files can keep exporting components.
import { safeHttpUrl } from '../../utils/safeUrl'

const DAY_MS = 24 * 60 * 60 * 1000

export const FORMAT_LABEL = {
  TV: 'TV', TV_SHORT: 'TV Short', MOVIE: 'Movie', SPECIAL: 'Special', OVA: 'OVA', ONA: 'ONA', MUSIC: 'Music',
}

export const titleOf = m => m?.title?.english || m?.title?.romaji || m?.title?.native || 'Untitled'
export const yearOf = m => m?.seasonYear || m?.startDate?.year || null
export const scoreOf = m => (m?.averageScore > 0 ? (m.averageScore / 10).toFixed(1) : null)

/** "Spring 2027", or '' until both are known */
export const seasonLabel = (season, year) => (season && year ? `${season.charAt(0)}${season.slice(1).toLowerCase()} ${year}` : '')

/** "in 5h" / "tomorrow" / "in 3 days" for a time in ms, counted in calendar days. */
export function untilText(at, now = Date.now()) {
  const ms = at - now
  if (ms <= 0) return 'out now'
  const h = Math.round(ms / 3600000)
  if (h < 24) return `in ${Math.max(1, h)}h`
  const midnight = t => new Date(t).setHours(0, 0, 0, 0)
  const d = Math.round((midnight(at) - midnight(now)) / DAY_MS)
  if (d <= 1) return 'tomorrow'
  if (d < 60) return `in ${d} days`
  const mo = Math.round(d / 30.4)
  return `in ${mo} months`
}

/**
 * The episode list for the Info page: AniList's airing schedule (what aired
 * and when) joined with the streaming episodes (titles, thumbnails, links).
 * total: how many episodes there are, when known. Sorted by episode number.
 * Each row: { episode, airingAt (ms) | null, aired, title, thumbnail, url, site }
 */
export function buildEpisodes({ schedule = [], streaming = [], total = null, now = Date.now() }) {
  const byEp = new Map()
  const row = ep => {
    if (!byEp.has(ep)) byEp.set(ep, { episode: ep, airingAt: null, aired: null, title: '', thumbnail: null, url: null, site: '' })
    return byEp.get(ep)
  }
  for (const s of schedule) {
    if (!s || !(s.episode > 0)) continue
    const r = row(s.episode)
    r.airingAt = s.airingAt ? s.airingAt * 1000 : null
    r.aired = r.airingAt ? r.airingAt <= now : null
  }
  const numbered = streaming.filter(Boolean)
    .map(s => ({ s, ep: Number((/episode\s*(\d+)/i.exec(s.title || '') || /^(\d+)\b/.exec(s.title || ''))?.[1]) || 0 }))
    .filter(({ ep }) => ep > 0)
  // Later seasons are sometimes numbered on from the first: those numbers
  // aren't this title's own, so none of them can be matched
  const foreign = total > 0 && numbered.some(({ ep }) => ep > total)
  for (const { s, ep } of foreign ? [] : numbered) {
    const r = row(ep)
    if (r.title) continue // the first source wins
    r.title = String(s.title || '').replace(/^\s*episode\s*\d+\s*[-–:.]?\s*/i, '').trim()
    r.thumbnail = safeHttpUrl(s.thumbnail)
    r.url = safeHttpUrl(s.url)
    r.site = s.site || ''
    if (r.aired == null) r.aired = true // a streaming episode is out
  }
  const rows = [...byEp.values()].sort((a, b) => a.episode - b.episode)
  return { rows }
}
