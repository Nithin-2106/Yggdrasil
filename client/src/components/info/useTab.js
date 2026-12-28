// Which tab of a page is open. It is in the address, so Back returns to it.
import { useEffect, useRef } from 'react'
import { useSearchParams } from 'react-router-dom'

/** tabs: [{ key }], the first one open unless another is asked for. */
export function useTab(tabs) {
  const [params, setParams] = useSearchParams()
  const panel = useRef(null)
  const first = tabs[0].key, asked = params.get('tab')
  const open = tabs.some(t => t.key === asked) ? asked : first

  // The last one tapped, which may not have opened yet
  const wanted = useRef(open)
  const openTab = key => {
    if (key === wanted.current) return
    wanted.current = key
    setParams(prev => {
      const next = new URLSearchParams(prev)
      if (key === first) next.delete('tab')
      else next.set('tab', key)
      return next
    }, { replace: true })
  }
  // From further down, a tab opens at its top
  const shown = useRef(open)
  useEffect(() => {
    wanted.current = open
    if (shown.current === open) return
    shown.current = open
    const el = panel.current
    if (el && el.getBoundingClientRect().top < (parseFloat(getComputedStyle(el).scrollMarginTop) || 0)) el.scrollIntoView({ block: 'start', behavior: 'instant' })
  }, [open])
  return { open, openTab, panel }
}
