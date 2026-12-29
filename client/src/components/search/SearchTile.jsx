// A title found by Search: its cover, with your status when it's in your list
import { Link } from 'react-router-dom'

const SHORT = { 'Plan to Watch': 'Planned', 'Plan to Read': 'Planned' }

/** list: useWorkList's; poster(item): the cover's image props */
export default function SearchTile({ item, list, poster, Emblem }) {
  const entry = list.find(item), image = item.cover && poster(item)
  const rest = [item.year, item.detail].filter(Boolean).join(' · ')
  return (
    <div className="se-tile">
      <Link className="se-hit" to={item.to} aria-label={[item.title, entry && `in your list: ${entry.status}`].filter(Boolean).join(', ')} />
      <span className="ip-cover">
        {image?.src ? <img {...image} alt="" loading="lazy" decoding="async" /> : <Emblem size={28} color="currentColor" strokeWidth={1.2} />}
        {entry && <span className="is-listed" style={{ '--sc': list.STATUS_CONFIG[entry.status]?.color }}>{SHORT[entry.status] || entry.status}</span>}
        {item.score && <span>★ {item.score}</span>}
      </span>
      <b>{item.title}</b>
      <small><span>{item.type}</span>{rest && <><i> · </i>{rest}</>}</small>
    </div>
  )
}
