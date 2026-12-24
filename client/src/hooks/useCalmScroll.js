import { useEffect } from 'react'

/**
 * Marks the page with `data-scrolling` while it scrolls, so rows passing under
 * the mouse can hold back their highlight: repainting it for each one made
 * long lists stutter.
 */
export function useCalmScroll() {
  useEffect(() => {
    const root = document.documentElement
    let timer = 0
    const rest = () => { timer = 0; delete root.dataset.scrolling }
    const onScroll = () => {
      if (!timer) root.dataset.scrolling = ''
      clearTimeout(timer)
      timer = setTimeout(rest, 140)
    }
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => { window.removeEventListener('scroll', onScroll); clearTimeout(timer); rest() }
  }, [])
}
