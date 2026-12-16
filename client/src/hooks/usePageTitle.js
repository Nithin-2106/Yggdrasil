import { useEffect } from 'react'

/**
 * Sets the browser tab title while a page is shown, e.g.
 * usePageTitle('Frieren · Alfheim') → "Frieren · Alfheim — Yggdrasil".
 * Pass a falsy title to leave the plain "Yggdrasil".
 */
export function usePageTitle(title) {
  useEffect(() => {
    document.title = title ? `${title} — Yggdrasil` : 'Yggdrasil'
  }, [title])
}
