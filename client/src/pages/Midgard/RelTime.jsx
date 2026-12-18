// "Added 3 days ago", with the full date as a tooltip and for screen readers.
// `short` shows just "3 days ago" (screen readers still hear the label).
import { relativeTime, fullDate } from '../../utils/display'

const srOnly = {
  position: 'absolute', width: 1, height: 1, padding: 0, margin: -1,
  overflow: 'hidden', clip: 'rect(0 0 0 0)', whiteSpace: 'nowrap', border: 0,
}

export default function RelTime({ date, label = 'Added', short = false, style }) {
  const rel = relativeTime(date)
  if (!rel) return null
  const full = fullDate(date)
  const text = label ? `${label} ${rel}` : rel
  return (
    <time dateTime={new Date(date).toISOString()} title={full} style={style}>
      <span aria-hidden="true">{short ? rel : text}</span>
      <span style={srOnly}>{`${text}, ${full}`}</span>
    </time>
  )
}
