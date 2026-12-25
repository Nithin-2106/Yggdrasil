// "Added 3 days ago", with the full date as a tooltip and for screen readers.
// `short` shows just "3 days ago" (screen readers still hear "Added").
import { relativeTime, fullDate } from '../../utils/display'
import { srOnly } from '../../components/dashboard/dashKit'

export default function RelTime({ date, short = false, style }) {
  const rel = relativeTime(date)
  if (!rel) return null
  const full = fullDate(date)
  const text = `Added ${rel}`
  return (
    <time dateTime={new Date(date).toISOString()} title={full} style={style}>
      <span aria-hidden="true">{short ? rel : text}</span>
      <span style={srOnly}>{`${text}, ${full}`}</span>
    </time>
  )
}
