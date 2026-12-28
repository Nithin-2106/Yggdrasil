// A title found by Search: its cover with your status or a + that plans it
import { Link } from 'react-router-dom'
import { workKey } from '../profile/useWorkList'

const SHORT = { 'Plan to Watch': 'Planned', 'Plan to Read': 'Planned' }
const Plus = () => <svg className="ml-i" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg>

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
        {!entry && list.ready && (
          <button type="button" className="se-plus" onClick={() => list.onAdd(item)} disabled={list.adding.has(workKey(item))} aria-label={`Add ${item.title} to ${list.plan}`} title={list.plan}><Plus /></button>
        )}
      </span>
      <b>{item.title}</b>
      <small><span>{item.type}</span>{rest && <><i> · </i>{rest}</>}</small>
    </div>
  )
}
