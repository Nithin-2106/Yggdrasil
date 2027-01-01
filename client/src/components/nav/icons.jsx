// The navbar's icons (24px grid, stroked in currentColor)
const PATHS = {
  dashboard: <><path d="M4 10.5 12 4l8 6.5" /><path d="M6 9v10h12V9" /><path d="M10 19v-5h4v5" /></>,
  archive:   <><path d="M3.5 4.5h17V9h-17z" /><path d="M5 9v10.5h14V9" /><path d="M9.5 13h5" /></>,
  myList:    <><path d="M7 3.5h10a1 1 0 0 1 1 1V20l-6-3.6L6 20V4.5a1 1 0 0 1 1-1z" /><path d="M9.5 8h5M9.5 11h3.5" /></>,
  compare:   <><path d="M12 4v16M8 20h8" /><path d="M5 7h14" /><path d="M5 7 2.5 13a3 3 0 0 0 5 0z" /><path d="m19 7-2.5 6a3 3 0 0 0 5 0z" /></>,
  oracle:    <><path d="M12 3.5 13.9 9l5.6 1.9-5.6 1.9L12 18.5l-1.9-5.7L4.5 10.9 10.1 9z" /><path d="M18.5 16.5v4M16.5 18.5h4" /></>,
  chronicle: <><path d="M4 12a8 8 0 1 0 2.4-5.7" /><path d="M4 4v3.5h3.5" /><path d="M12 8v4.2l2.8 1.8" /></>,
  legends:   <><path d="M6 21V8l6-5 6 5v13M6 14h12M9 14V9.500a3 3 0 0 1 6 0V14M4 21h16" /></>,
  search:    <><circle cx="10.5" cy="10.5" r="6.5" /><path d="M15.5 15.5 21 21" /></>,
  analytics: <><path d="M4 20h16" /><path d="M6.500 20v-6M12 20V5M17.500 20V10" /></>,
  more:      <path d="M12 3.500 15 6.500 12 9.500 9 6.500zM6 9.500l3 3-3 3-3-3zM18 9.500l3 3-3 3-3-3zM12 15.500l3 3-3 3-3-3z" />,
  chevron:   <path d="m6 9 6 6 6-6" />,
}

export function Icon({ name, size = 18, strokeWidth = 1.7 }) {
  return (
    <svg className="rn-icon" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      {PATHS[name]}
    </svg>
  )
}

/** A place's own sign: a stroked icon, or a realm's rune in its colour. */
export const Sign = ({ item, size }) => (item.rune ? <span className="rn-rune">{item.rune}</span> : <Icon name={item.icon} size={size} />)
