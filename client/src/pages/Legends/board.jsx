// The Dashboards' own Top 10, filled with people instead of titles
import { useDialog } from '../TmdbRealm/useDialog'
import { FONT } from '../TmdbRealm/fonts'
import { listName } from '../../utils/legends'
import { Throne } from '../../components/legends/Throne'
import { C, Filigree, useHall } from './look'
import { searchPeople } from './people'
import { Pic } from './parts'

export const DASH = {
  C, FONT, RANK_COLOR: ['#f0cd86', '#d5d3dc', '#d79a6c'], Filigree, Emblem: Throne, prefix: 'lg', glass: '24,10,17', panel: ['59,30,44', '30,14,22'], shade: '16,6,11',
  overlay: 'rgba(10,4,7,.88)', searchEnd: '#e9a08f', railMemory: 'lg:rail:', KnotRule: () => null,
  RuneStone: ({ rune, color, size }) => <span style={{ display: 'grid', placeItems: 'center', width: size, height: size, flex: 'none', border: `1px solid ${color}66`, borderRadius: 4, color, font: `700 13px ${FONT.display}` }}>{rune}</span>,
}

const fill = { width: '100%', height: '100%', objectFit: 'cover' }
const useDlg = (close, input) => useDialog(close, { initialFocus: input })

// A real <button> would keep the poster from being dragged
function Seat({ entry, style, children, ...rest }) {
  const hall = useHall(), id = entry.tmdbId, on = hall.picked === id, a = hall.about(id), title = entry.position <= 3 && hall.title(id)
  const known = !!hall.person(id) // until then nothing can be counted
  const open = () => hall.pick(id)
  return (
    <div role="button" tabIndex={0} {...rest} className={`lg-seat${on ? ' is-on' : ''}`} aria-pressed={on} aria-label={known ? `${rest['aria-label']}, ${a.done.length} finished` : rest['aria-label']} style={style}
      onClick={open} onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open() } }}>
      {children}
      <span className="lg-plate"><b>{entry.title}</b>{title && <i>{title}</i>}<small>{known ? `${a.done.length} finished` : '…'}{a.avg > 0 && <em>★ {a.avg.toFixed(1)}</em>}</small></span>
    </div>
  )
}

/** photoOf(id): the one you chose for someone, should they come back */
export function boardFor(key, photoOf) {
  const one = key.endsWith('f') ? 'actress' : 'actor'
  const url = `/api/top10/${key}`
  return {
    idKey: 'tmdbId', regions: null, railMemoryKey: key,
    api: { list: () => url, slot: (_, pos) => `${url}/${pos}`, reorder: () => url },
    emptySlot: i => ({ position: i + 1, tmdbId: null, title: '', coverImage: '' }),
    entryBody: e => ({ tmdbId: e.tmdbId, title: e.title, coverImage: e.coverImage }),
    itemBody: p => ({ tmdbId: p.id, title: p.name, coverImage: photoOf(p.id) || p.photo }),
    cardTone: () => C.gold,
    PosterLink: Seat,
    Cover: ({ src, width }) => <Pic src={src} sizes={`${width}px`} draggable={false} style={fill} />,
    search: q => searchPeople(q, key),
    resultId: p => p.id, resultTitle: p => p.name, resultTone: () => C.gold,
    ResultCover: ({ item }) => <Pic src={item.photo} sizes="120px" style={fill} />,
    SearchBusy: null,
    SearchError: ({ onRetry, sidePad }) => <p className="lg-lost" role="alert" style={{ padding: `0 ${sidePad}px 20px` }}>Couldn’t reach TMDB. <button type="button" className="ip-link" onClick={onRetry}>Try again</button></p>,
    LoadError: () => null, // the page loads the list, and says so itself
    useDialog: useDlg,
    labels: {
      title: `Top 10 ${listName(key)}`, noun: one,
      removed: name => `${name} left your Top 10`, clearFailed: () => 'Couldn’t take them off the list. Please try again.', reorderFailed: 'Couldn’t save the new order. Please try again.',
      dialog: pos => `Choose an ${one} for seat ${pos}`, inputLabel: () => `Search an ${one}`, placeholder: () => 'Search by name…',
      noResults: q => `No one found for “${q}”`, searching: 'Searching…', subtitle: () => ({ text: listName(key), color: C.textMuted }),
    },
  }
}
