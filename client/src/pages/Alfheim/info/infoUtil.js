import { buildEpisodes, untilText } from '../extrasUtil'

// An anime's running time, episodes and the staff worth naming on its page
export function formatRuntime(duration, format) {
  if (!duration) return null
  return format === 'Movie' ? `${duration}m` : `${duration}m/ep`
}

// Roles often carry a suffix like "Script (eps 1-3)" — match on the base role
const STAFF_ROLES = ['Director', 'Series Composition', 'Character Design', 'Music', 'Original Creator', 'Script', 'Episode Director', 'Sound Director']
export function pickStaff(data) {
  return (data.staff?.edges || []).filter((e) =>
    STAFF_ROLES.includes(e.role?.replace(/\s*\(.*\)\s*$/, ''))
  ).slice(0, 8)
}

const day = at => new Date(at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
const moment = at => new Date(at).toLocaleString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })

/** AniList's airing schedule and streaming episodes, as the page's episode rows */
export function episodeRows(extras, now, total) {
  if (!extras) return []
  return buildEpisodes({ schedule: extras.schedule, streaming: extras.streaming, total, now }).rows.map(r => ({
    n: r.episode, name: r.title, image: r.thumbnail, out: r.aired !== false, day: r.airingAt && day(r.airingAt),
    when: r.airingAt && (r.aired ? day(r.airingAt) : `Airs ${moment(r.airingAt)}, ${untilText(r.airingAt, now)}`),
    link: r.url && { url: r.url, site: r.site },
  }))
}
