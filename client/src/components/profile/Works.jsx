// The sections under a character's or person's box: a heading, a way to
// narrow it down, a grid (or a sideways row) and more on request
import { useIsCompact } from '../../hooks/useMediaQuery'
import Rail from '../Rail'
import Section from '../info/Section'

/** filters: { label, value, onChange, options: [{ value, label, count }] } */
function Filters({ filters: { label, value, onChange, options } }) {
  return (
    <div className="pf-filters" role="group" aria-label={label}>
      {options.map(o => (
        <button key={o.value} type="button" aria-pressed={o.value === value} onClick={() => onChange(o.value)}>
          {o.label}{o.count != null && <small>{o.count}</small>}
        </button>
      ))}
    </div>
  )
}

/** pages: { hasNext, loading, failed, more } */
function More({ pages: { hasNext, loading, failed, more }, Emblem }) {
  if (!hasNext) return null
  return (
    <div className="ar-end pf-more">
      {failed && <p role="alert">Couldn’t load more.</p>}
      <button type="button" className="ar-more" onClick={() => !loading && more()} aria-disabled={!!loading}>
        <span className={loading ? 'ar-spin' : undefined}><Emblem size={15} color="currentColor" strokeWidth={1.8} /></span>
        {loading ? 'Loading…' : failed ? 'Retry' : 'Show more'}
      </button>
    </div>
  )
}

export function ProfileSection({ look, title, rune, count, filters, pages, empty, children }) {
  return (
    <Section look={look} title={title} rune={rune} count={count}>
      {filters?.options.length > 1 && <Filters filters={filters} />}
      {empty ? <p className="pf-empty">{empty}</p> : children}
      {pages && <More pages={pages} Emblem={look.Emblem} />}
    </Section>
  )
}

/**
 * Titles as the realm's own Archive cards. items: what its Card takes, with
 * `detail` holding the part they had in it. row: one sideways row, not a grid.
 */
export default function Works({ items, Card, row, look, title, ...section }) {
  const isCompact = useIsCompact()
  const cards = items.map(item => <Card key={item.key} item={{ ...item, part: item.detail }} isCompact={isCompact} />)
  return (
    <ProfileSection look={look} title={title} {...section}>
      {row
        ? <Rail bleed label={title} colors={look} style={{ gap: isCompact ? 10 : 16 }}>{cards}</Rail>
        : <div className="ar-grid">{cards}</div>}
    </ProfileSection>
  )
}
