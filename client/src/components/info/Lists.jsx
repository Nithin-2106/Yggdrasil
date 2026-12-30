// Rows of faces and covers: people, related titles, titles you may also like
import { Link } from 'react-router-dom'
import { Throne } from '../legends/Throne'
import { Card, SeeAll } from './Carving'

const initial = name => (name || '?').trim()[0]?.toUpperCase()

/** items: [{ key, image, name, sub, to, subTo, subLabel, main, legend: in your Legends }]; few: how many without `full` */
export function People({ look, title, rune, items, full, onAll }) {
  const shown = full ? items : items.slice(0, 6)
  return (
    <Card look={look} title={title} rune={rune} aside={full && items.length} end={!full && items.length > 6 && <SeeAll what={title} count={items.length} onClick={onAll} />}>
      <ul className="ip-people">
        {shown.map(p => {
          const Name = p.to ? Link : 'span'
          const link = p.to ? { to: p.to } : {}
          const role = p.main ? 'Main' : null
          return (
            <li key={p.key}>
              <Name {...link} className="ip-face" tabIndex={p.to ? -1 : undefined} aria-hidden="true">{p.image ? <img src={p.image} alt="" loading="lazy" decoding="async" /> : initial(p.name)}{p.legend && <i title="In your Legends"><Throne size={14} strokeWidth={2} /></i>}</Name>
              <div>
                <Name {...link}><b>{p.name}</b>{p.legend && <span className="sr-only">, in your Legends</span>}{!p.subTo && (p.sub || role) && <small>{[role, p.sub].filter(Boolean).join(' · ')}</small>}</Name>
                {p.subTo && <>{role && <small>{role}</small>}<Link className="is-sub" to={p.subTo} aria-label={p.subLabel}><small>{p.sub}</small></Link></>}
              </div>
            </li>
          )
        })}
      </ul>
    </Card>
  )
}

/** items: [{ key, to, cover: <img> props, title, sub, corner, label, listed: { text, color } }] */
export function Tiles({ look, title, rune, items, limit, onAll, state = 'ready', onRetry, ref }) {
  const { C, Emblem } = look
  if (state === 'error') return (
    <Card look={look} title={title} rune={rune}><div role="alert"><p className="ip-note">These couldn’t be loaded from AniList.</p><button type="button" className="ip-btn" onClick={onRetry}>Try again</button></div></Card>
  )
  if (state === 'ready' && !items.length) return null
  const shown = limit ? items.slice(0, limit) : items
  return (
    <Card look={look} title={title} rune={rune} ref={ref} aside={!limit && items.length > 0 && items.length} end={shown.length < items.length && <SeeAll what={title} count={items.length} onClick={onAll} />}>
      {state === 'loading' ? <div className="ip-tiles" role="status" aria-label="Loading titles">{Array.from({ length: limit || 6 }, (_, i) => <span key={i} className="ip-wait" style={{ aspectRatio: '2 / 3' }} />)}</div> : (
        <ul className="ip-tiles">
          {shown.map(t => {
            const Box = t.to ? Link : 'div'
            return (
              <li key={t.key}>
                <Box {...(t.to ? { to: t.to, 'aria-label': [t.title, t.sub, t.label, t.listed && `in your list: ${t.listed.text}`].filter(Boolean).join(', ') } : {})}>
                  <span className="ip-cover">
                    {t.cover?.src ? <img {...t.cover} alt="" loading="lazy" decoding="async" /> : <Emblem size={26} color={C.textDim} strokeWidth={1.2} />}
                    {t.listed && <span className="is-listed" style={{ '--sc': t.listed.color }}>{t.listed.text}</span>}
                    {t.corner && <span title={t.label}>{t.corner}</span>}
                  </span>
                  <b>{t.title}</b>{t.sub && <small>{t.sub}</small>}
                </Box>
              </li>
            )
          })}
        </ul>
      )}
    </Card>
  )
}
