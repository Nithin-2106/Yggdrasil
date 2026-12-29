// The bar of tabs on a title's, a person's and a character's page, and the
// side column that stays in view
import { useEffect, useRef } from 'react'

/**
 * A side column that stays where it is while the page scrolls. One taller than
 * the window scrolls by itself, and fades at an edge that hides more of it.
 */
export function Side({ children }) {
  const ref = useRef(null)
  useEffect(() => {
    const el = ref.current
    if (!el || typeof ResizeObserver === 'undefined') return undefined
    const read = () => {
      const under = el.scrollHeight - el.clientHeight - el.scrollTop
      el.toggleAttribute('data-above', el.scrollTop > 4)
      el.toggleAttribute('data-below', under > 4)
    }
    const watch = new ResizeObserver(read)
    watch.observe(el)
    watch.observe(el.firstElementChild)
    el.addEventListener('scroll', read, { passive: true })
    return () => { watch.disconnect(); el.removeEventListener('scroll', read) }
  }, [])
  return <div className="ip-side" ref={ref}><div className="ip-col">{children}</div></div>
}

/** tabs: [{ key, label, rune, count }]; counts: show them on a phone too, where there is room */
export default function Tabs({ label, tabs, open, phone, counts = !phone, onOpen }) {
  const ref = useRef(null)
  // The open one is never out of sight at the edge of a narrow screen
  useEffect(() => {
    const bar = ref.current, tab = bar?.querySelector('[aria-selected="true"]')
    if (tab) bar.scrollLeft = tab.offsetLeft - (bar.clientWidth - tab.offsetWidth) / 2
  }, [open, tabs.length])
  const onKeyDown = e => {
    const at = tabs.findIndex(t => t.key === open)
    const to = { ArrowRight: (at + 1) % tabs.length, ArrowLeft: (at - 1 + tabs.length) % tabs.length, Home: 0, End: tabs.length - 1 }[e.key]
    if (to === undefined) return
    e.preventDefault()
    onOpen(tabs[to].key)
    ref.current.children[to].focus()
  }
  return (
    <div className="ip-tabs" role="tablist" aria-label={label} ref={ref} onKeyDown={onKeyDown}>
      {tabs.map(t => (
        <button key={t.key} type="button" role="tab" id={`ip-tab-${t.key}`} aria-controls="ip-panel" aria-selected={t.key === open} tabIndex={t.key === open ? 0 : -1} onClick={() => onOpen(t.key)}>
          {!phone && <i aria-hidden="true">{t.rune}</i>}{t.label}{counts && t.count > 0 && <small aria-hidden="true">{t.count}</small>}
        </button>
      ))}
    </div>
  )
}
