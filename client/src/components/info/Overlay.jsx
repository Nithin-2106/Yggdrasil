// Something shown full size over the page: a photo, a trailer. A press on
// the dark around it closes it. Its opener owns the dialog (useFeatureDialog).
export const Arrow = ({ dir = 1 }) => <svg className="yf-i" viewBox="0 0 24 24" aria-hidden="true"><path d={dir < 0 ? 'M15 5l-7 7 7 7' : 'M9 5l7 7-7 7'} /></svg>

export function Overlay({ ref, label, title, onClose, children, ...rest }) {
  return (
    <div className="ip-over" ref={ref} role="dialog" aria-modal="true" aria-label={label} onClick={e => { if (e.target === e.currentTarget) onClose() }} {...rest}>
      <header>
        <span>{title}</span>
        <button type="button" className="ip-round" aria-label="Close" onClick={onClose}><svg className="yf-i" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg></button>
      </header>
      {children}
    </div>
  )
}
