// A character's or person's page while it loads, and when it can't be shown
import { useAniListBusy } from '../../hooks/useAniListBusy'
import { themeVars } from '../featureTheme'
import '../Features.css'
import '../carved.css'
import '../info/Info.css'
import './Profile.css'

export function BackButton({ onBack }) {
  return (
    <button type="button" className="cv-btn pf-back" onClick={onBack}>
      <svg className="yf-i" viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7" /></svg>Back
    </button>
  )
}

export function ProfileSkeleton({ C, onBack }) {
  const busy = useAniListBusy()
  return (
    <div className="yf nf nf-skel pf" style={themeVars(C)} aria-busy="true">
      <BackButton onBack={onBack} />
      {busy && <p className="nf-note" role="status">AniList is busy, retrying…</p>}
      <span className="nf-sr" role="status">Loading this page</span>
      <div className="nf-hero" aria-hidden="true">
        <div className="pf-photo"><div className="nf-poster" /></div>
        <div className="nf-main"><i style={{ width: '62%', height: 46 }} /><i style={{ width: '34%', height: 20 }} /><i style={{ width: '88%', height: 72 }} /><i style={{ width: '88%', height: 72 }} /></div>
      </div>
    </div>
  )
}

// what: 'person' | 'character'; failed: it may be there, so asking again may help
export function ProfileLost({ C, Emblem, what, failed, onRetry, onBack }) {
  return (
    <div className="yf nf nf-lost pf" style={themeVars(C)} role="alert">
      <Emblem size={48} color={C.gold} strokeWidth={1} />
      <h2 className="cv-head">{failed ? `This ${what} couldn’t be loaded` : 'This link leads nowhere'}</h2>
      <p>{failed ? 'The link may be wrong, or the site they come from didn’t answer.' : `There is no ${what} at this address.`}</p>
      <div className="nf-acts">
        {failed && <button type="button" className="cv-btn is-main" onClick={onRetry}>Try again</button>}
        <button type="button" className="cv-btn" onClick={onBack}>Back</button>
      </div>
    </div>
  )
}
