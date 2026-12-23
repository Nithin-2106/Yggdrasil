// My List's layout (the table / card list, or a cover grid), remembered on
// this device.
import { useCallback, useState } from 'react'

const keyFor = slug => `ygg:${slug}:listView`
const VIEWS = new Set(['table', 'grid'])

function read(slug) {
  try {
    const v = localStorage.getItem(keyFor(slug))
    return VIEWS.has(v) ? v : 'table'
  } catch {
    return 'table'
  }
}

export function useListView(slug) {
  const [view, setView] = useState(() => read(slug))
  const choose = useCallback(v => {
    const next = VIEWS.has(v) ? v : 'table'
    setView(next)
    try { localStorage.setItem(keyFor(slug), next) } catch { /* private mode: this visit only */ }
  }, [slug])
  return [view, choose]
}
