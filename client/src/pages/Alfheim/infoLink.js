// Poster cards and title links are real anchors (<Link to={infoTo(id)}>), so
// middle-click, Ctrl/Cmd-click and "Open in new tab" work. A plain click is
// handled by React Router like any in-app navigation.
export const infoTo = id => `/alfheim?page=Info&id=${encodeURIComponent(id)}`

// Anchors that wrap a card keep the card's own colours and layout
export const linkReset = { color: 'inherit', textDecoration: 'none', WebkitTapHighlightColor: 'transparent' }

// Character and person (staff / voice actor) pages
export const characterTo = id => `/alfheim?page=Character&id=${encodeURIComponent(id)}`
export const personTo    = id => `/alfheim?page=Person&id=${encodeURIComponent(id)}`
