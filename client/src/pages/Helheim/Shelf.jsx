// The pieces the Dashboard and My List share: which kind is shown, and the
// strip that chooses it (?show=)
import { useSearchParams } from 'react-router-dom'
import { SHELVES } from './shelves'

export function Shelf({ shown, onPick, counts }) {
  return (
    <div className="hk" role="group" aria-label="Show">
      {SHELVES.map(s => <button key={s.key} type="button" aria-pressed={s.key === shown.key} onClick={() => onPick(s.key)}>{s.label}{counts && <small>{counts(s)}</small>}</button>)}
    </div>
  )
}
export function useShelf() {
  const [params, setParams] = useSearchParams()
  const shown = SHELVES.find(s => s.key === params.get('show')) || SHELVES[0]
  const pick = key => setParams(prev => {
    const next = new URLSearchParams(prev)
    if (key === 'all') next.delete('show'); else next.set('show', key)
    return next
  }, { replace: true })
  return [shown, pick]
}
