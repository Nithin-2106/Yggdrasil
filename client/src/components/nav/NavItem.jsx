import { Link } from 'react-router-dom'

// A plain left click (not a new-tab click) can be handled in the app
export const isPlainClick = e => e.button === 0 && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey && !e.defaultPrevented

/**
 * One destination: a router link ({ to, state, onNavigate }).
 * `onNavigate` replaces a plain click (the href still serves new-tab
 * clicks); `onDone` closes whatever menu holds the item.
 */
export default function NavItem({ item, className, onDone, children, ...rest }) {
  return (
    <Link
      to={item.to}
      state={item.state}
      className={className}
      aria-current={item.active ? 'page' : undefined}
      onClick={e => {
        if (item.onNavigate && isPlainClick(e)) { e.preventDefault(); item.onNavigate() }
        onDone?.()
      }}
      {...rest}
    >
      {children}
    </Link>
  )
}
