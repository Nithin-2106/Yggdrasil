// "Added 3 days ago", with the full date on hover (title) and for screen
// readers. For when something happened; dates that are the content itself
// (started, finished, airs) stay exact.
import { relativeTime, fullDate } from '../../utils/display'

const visuallyHidden = { position: 'absolute', width: 1, height: 1, overflow: 'hidden', clip: 'rect(0 0 0 0)', whiteSpace: 'nowrap' }

export default function RelativeDate({ at, prefix = 'Added', style }) {
  if (!at) return null
  const d = new Date(at)
  if (Number.isNaN(d.getTime())) return null
  const full = fullDate(d)
  const rel  = relativeTime(d)
  return (
    <time dateTime={d.toISOString()} title={full} style={{ position: 'relative', whiteSpace: 'nowrap', ...style }}>
      {prefix ? `${prefix} ${rel}` : rel}
      <span style={visuallyHidden}>, {full}</span>
    </time>
  )
}
