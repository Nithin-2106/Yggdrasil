// A title in the Archive's grid, the same in every realm. The realm passes
// its colours for the type badge and the list status.
import { Link } from 'react-router-dom'

const SHORT_STATUS = { 'Plan to Watch': 'Planned', 'Plan to Read': 'Planned' }

export default function ArchiveCard({ item, color, poster, entryStatus, statusStyle, linkState, Emblem, Filigree, isCompact }) {
  const { title, type, year, score, detail, to } = item
  return (
    <Link
      to={to}
      state={linkState}
      className="ar-card"
      style={{ '--tc': color }}
      aria-label={entryStatus ? `${title}, in your list: ${entryStatus}` : title}
    >
      <span className="ar-art">
        {poster?.src ? <img {...poster} alt="" loading="lazy" decoding="async" /> : <span className="ar-noart"><Emblem size={30} color="currentColor" strokeWidth={1.2} /></span>}
        <span className="ar-shade" />
        <span className="ar-glow" />
        <span className="ar-corners"><Filigree color={color} size={isCompact ? 10 : 13} opacity={0.9} /></span>
        <span className="ar-badges">
          <span className="ar-badge">{type}</span>
          {entryStatus && statusStyle && (
            <span className="ar-badge" style={{ '--tc': statusStyle.color }} title={`In your list: ${entryStatus}`}>
              <span className="ar-badge-rune" aria-hidden="true">{statusStyle.rune}</span>
              {isCompact ? SHORT_STATUS[entryStatus] || entryStatus : entryStatus}
            </span>
          )}
        </span>
        {score && <span className="ar-badge ar-score">★ {score}</span>}
      </span>
      <span className="ar-title">{title}</span>
      <span className="ar-meta">
        {year && <span>{year}</span>}
        {year && detail && <span className="ar-dot" aria-hidden="true" />}
        {detail && <span className="ar-detail">{detail}</span>}
      </span>
    </Link>
  )
}
