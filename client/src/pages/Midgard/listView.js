// My List's layout (the table / card list, or a cover grid), remembered on
// this device.
import { useCallback, useState } from 'react'

const KEY = 'ygg:midgard:listView'
const VIEWS = new Set(['table', 'grid'])

function read() {
  try {
    const v = localStorage.getItem(KEY)
    return VIEWS.has(v) ? v : 'table'
  } catch {
    return 'table'
  }
}

export function useListView() {
  const [view, setView] = useState(read)
  const choose = useCallback(v => {
    const next = VIEWS.has(v) ? v : 'table'
    setView(next)
    try { localStorage.setItem(KEY, next) } catch { /* private mode: this visit only */ }
  }, [])
  return [view, choose]
}
