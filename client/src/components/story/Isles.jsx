// The Story map's isles: a cover in a carved arch on its own rock
import { memo, useMemo } from 'react'
import { REALM_META } from '../featureTheme'
import { drawIsle } from './scenery'

/** A rock under `width` px of covers. */
export const Rock = memo(function Rock({ seed, width, pad, kind, lit = false, flag = false }) {
  const isle = useMemo(() => drawIsle({ seed, width, pad, kind, lit, flag }), [seed, width, pad, kind, lit, flag])
  return <svg className="sm-rock" viewBox={`0 0 ${isle.width} 62`} width={isle.width} height="62" aria-hidden="true" dangerouslySetInnerHTML={{ __html: isle.svg }} />
})

/** A part's cover, to press. state: 'f' | 'w' | 'p' | 'x' | '' */
export function Arch({ part, state, says, chosen, onChoose }) {
  return (
    <button type="button" className={`sm-arch ${state ? `is-${state}` : ''}`} aria-pressed={chosen} aria-label={[part.title, says].filter(Boolean).join(', ')} onClick={() => onChoose(part.key)}>
      <i className="sm-gem" />
      {part.cover ? <img src={part.cover} alt="" loading="lazy" decoding="async" draggable="false" /> : <span className="sm-blank"><i /></span>}
    </button>
  )
}

/** Where a story sets out when it was never a book first. */
export const Harbour = ({ realm }) => <div className="sm-arch is-harbour" aria-hidden="true"><i className="sm-gem" /><span className="sm-blank">{REALM_META[realm].rune}</span></div>
