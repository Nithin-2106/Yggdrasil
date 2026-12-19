// Airing times for Currently Watching and This Week
export const HOUR_MS = 60 * 60 * 1000
export const DAY_MS  = 24 * HOUR_MS

// The next episode still to come (the cached schedule can be a little old)
export function nextEpisode(airing, now) {
  if (!airing) return null
  return airing.upcoming.find(n => n.airingAt > now) || (airing.next.airingAt > now ? airing.next : null)
}

// "in 3h" / "in 40m" inside a day, else the weekday, else the date
export function whenLabel(at, now) {
  const ms = at - now
  if (ms < HOUR_MS) return `in ${Math.max(1, Math.round(ms / 60000))}m`
  if (ms < DAY_MS)  return `in ${Math.floor(ms / HOUR_MS)}h`
  if (ms < 6 * DAY_MS) return new Date(at).toLocaleDateString(undefined, { weekday: 'short' })
  return new Date(at).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
}
export const timeLabel = at => new Date(at).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' })

export const startOfDay = t => { const d = new Date(t); d.setHours(0, 0, 0, 0); return d.getTime() }
