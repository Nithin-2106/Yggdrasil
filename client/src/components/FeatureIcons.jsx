// Small line icons for the shared feature panels.
const P = props => <svg className="yf-i" viewBox="0 0 24 24" aria-hidden="true" {...props} />

export const I = {
  x: <P><path d="M6 6l12 12M18 6L6 18" /></P>,
  plus: <P><path d="M12 5v14M5 12h14" /></P>,
  edit: <P><path d="M4 20h4L19 9l-4-4L4 16v4z" /><path d="M13.5 6.5l4 4" /></P>,
  trash: <P><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13" /></P>,
  search: <P><circle cx="11" cy="11" r="6.5" /><path d="M16 16l4.5 4.5" /></P>,
  spark: <P><path d="M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5L18 18M6 18l2.5-2.5M15.5 8.5L18 6" /></P>,
  dice: <P><rect x="4" y="4" width="16" height="16" rx="3" /><circle cx="9" cy="9" r="1.2" /><circle cx="15" cy="15" r="1.2" /><circle cx="15" cy="9" r="1.2" /><circle cx="9" cy="15" r="1.2" /></P>,
  play: <P><path d="M8 5l11 7-11 7V5z" /></P>,
  external: <P><path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5" /></P>,
  clock: <P><circle cx="12" cy="12" r="8.5" /><path d="M12 7.5V12l3 2" /></P>,
  filter: <P><path d="M4 5h16l-6 7.5V19l-4-2v-4.5L4 5z" /></P>,
  check: <P><path d="M5 12.5l4.5 4.5L19 7.5" /></P>,
  link: <P><path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1" /><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1" /></P>,
  arrow: <P><path d="M5 12h14M13 6l6 6-6 6" /></P>,
  tag: <P><path d="M3 12V4h8l10 10-8 8L3 12z" /><circle cx="7.5" cy="8" r="1.4" /></P>,
  layers: <P><path d="M12 3l9 5-9 5-9-5 9-5z" /><path d="M3 13l9 5 9-5" /></P>,
  gap: <P><path d="M4 7h6M14 7h6M4 12h16M4 17h4M12 17h8" /></P>,
  tv: <P><rect x="3" y="5" width="18" height="12" rx="2" /><path d="M8 21h8M12 17v4" /></P>,
  history: <P><path d="M4 12a8 8 0 1 0 2.4-5.7L4 8.5" /><path d="M4 4v4.5h4.5M12 8v4l3 2" /></P>,
}
