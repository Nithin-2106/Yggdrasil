// Pure helpers behind the shared Top 10 board (Top10Board.jsx).

// Ten empty slots, shaped by the realm (`emptySlot(i)` is slot i + 1)
export const emptyEntries = emptySlot => Array.from({ length: 10 }, (_, i) => emptySlot(i))

// The server's list as exactly ten slots in order, empty where it has none
export function normaliseEntries(rawEntries, emptySlot) {
  return Array.from({ length: 10 }, (_, i) => {
    const found = (rawEntries || []).find(e => e.position === i + 1)
    return found || emptySlot(i)
  })
}

// Moves the slot at index `from` to index `to`: the positions in their new order
export function movedOrder(entries, from, to) {
  const order = entries.map(e => e.position)
  const [moved] = order.splice(from, 1)
  order.splice(to, 0, moved)
  return order
}

// A slot's address, telling the server which title this device saw in it
export const slotSeen = (url, id) => `${url}?was=${id ?? ''}`

// Where a title taken off the Top 10 goes back to on Undo: its own slot if
// that is still empty, else the first free one (none: Undo fails)
export function undoSlot(entries, pos, idKey) {
  const own = entries.find(e => e.position === pos)
  return own && !own[idKey] ? pos : entries.find(e => !e[idKey])?.position
}
