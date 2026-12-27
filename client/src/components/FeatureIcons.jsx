// Small line icons for the shared feature panels.
const P = props => <svg className="yf-i" viewBox="0 0 24 24" aria-hidden="true" {...props} />

export const I = {
  x: <P><path d="M6 6l12 12M18 6L6 18" /></P>,
  plus: <P><path d="M12 5v14M5 12h14" /></P>,
  trash: <P><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13" /></P>,
  search: <P><circle cx="11" cy="11" r="6.5" /><path d="M16 16l4.5 4.5" /></P>,
  dice: <P><rect x="4" y="4" width="16" height="16" rx="3" /><circle cx="9" cy="9" r="1.2" /><circle cx="15" cy="15" r="1.2" /><circle cx="15" cy="9" r="1.2" /><circle cx="9" cy="15" r="1.2" /></P>,
  arrow: <P><path d="M5 12h14M13 6l6 6-6 6" /></P>,
  gap: <P><path d="M4 7h6M14 7h6M4 12h16M4 17h4M12 17h8" /></P>,
}
