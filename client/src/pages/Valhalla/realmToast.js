// One toast for the whole realm. Valhalla.jsx owns the shared UndoToast and
// registers its `show` here, so any page, card or dialog can announce a
// removal with an Undo button (or a plain message, with no `onUndo`) and the
// toast outlives the page that raised it.
let handler = null

/** Called by the realm shell; returns an unregister function. */
export function registerRealmToast(show) {
  handler = show
  return () => { if (handler === show) handler = null }
}

/** Shows `message`, with an Undo button when `onUndo` is given. */
export function announce(message, onUndo) {
  handler?.(message, onUndo)
}
