// What had the focus before something opened over the page, to give it back
// afterwards. Once someone has typed, a browser draws the keyboard's ring around
// whatever gets the focus next, so what was opened by a tap or a click is marked
// until the focus moves on, and index.css draws no ring around it.
export function rememberFocus() {
  const el = document.activeElement
  const ring = !!el?.matches?.(':focus-visible:not([data-tapped])')
  return {
    el,
    giveBack() {
      if (!el?.isConnected || typeof el.focus !== 'function') return
      if (!ring && el !== document.body) {
        el.setAttribute('data-tapped', '')
        el.addEventListener('blur', () => el.removeAttribute('data-tapped'), { once: true })
      }
      el.focus({ preventScroll: true })
      // (out of sight it can't take it)
      if (document.activeElement !== el) el.removeAttribute('data-tapped')
    },
  }
}
