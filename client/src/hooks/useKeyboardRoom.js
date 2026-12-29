import { useEffect } from 'react'

/**
 * While `on`, the page knows how high the part of the screen above a phone's
 * keyboard is, as the CSS variable --seen: a keyboard covers what is fixed to
 * the screen instead of making it smaller.
 */
export function useKeyboardRoom(on = true) {
  useEffect(() => {
    const view = window.visualViewport
    if (!on || !view) return undefined
    const root = document.documentElement
    // (zoomed in, the visible part is smaller without any keyboard)
    const read = () => root.style.setProperty('--seen', `${Math.round(view.height * view.scale)}px`)
    read()
    view.addEventListener('resize', read)
    return () => { view.removeEventListener('resize', read); root.style.removeProperty('--seen') }
  }, [on])
}
