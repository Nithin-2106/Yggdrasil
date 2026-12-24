// Hover, focus and motion rules for My List's rows, cards and tags
import { useCalmScroll } from '../../../hooks/useCalmScroll'
import { useRealm } from '../realmContext'

export default function MyListStyles() {
  useCalmScroll()
  const { C } = useRealm()
  return (
    <style>{`
      :root:not([data-scrolling]) .mid-ml-row:hover td, .mid-ml-row:focus-visible td { background: rgba(${C.rgb.raised},0.55); }
      :root:not([data-scrolling]) .mid-ml-row:hover .mid-ml-title, .mid-ml-row:focus-visible .mid-ml-title { color: ${C.text} !important; }
      .mid-ml-gem { opacity: .3; transition: opacity .25s; }
      :root:not([data-scrolling]) .mid-ml-row:hover .mid-ml-gem, .mid-ml-row:focus-visible .mid-ml-gem { opacity: 1; }
      :root:not([data-scrolling]) .mid-ml-row-nav:hover .mid-ml-thumb { border-color: ${C.gold}99 !important; } /* zooming the cover made long lists scroll badly */
      .mid-ml-row:has(.mid-ml-link:focus-visible) td { background: rgba(${C.rgb.raised},0.55); }
      .mid-ml-row:has(.mid-ml-link:focus-visible) .mid-ml-title { color: ${C.text} !important; }
      .mid-root .mid-ml-row:focus-visible { outline-offset: -2px; }
      .mid-ml-card { transition: transform .2s ease; }
      .mid-ml-card:has(.mid-ml-card-link:active) { transform: scale(.985); }
      .mid-ml-edit { transition: background .2s, border-color .2s; }
      .mid-ml-edit:hover { background: ${C.goldSoft} !important; border-color: ${C.gold} !important; }
      .mid-ml-spin { animation: mid-ml-turn 6s linear infinite; }
      .mid-ml-tags .yf-tagline > button { cursor: pointer; border: none; font-family: inherit; }
      .mid-ml-tags .yf-tagline > button:focus-visible { outline: 2px solid ${C.gold}; outline-offset: 2px; }
      @media (max-width: 1023px) {
        .mid-ml-tags .yf-tagline { gap: 6px; }
        .mid-ml-tags .yf-tagline > button { min-height: 44px; padding: 0 12px; }
      }
      @keyframes mid-ml-turn { to { transform: rotate(360deg); } }
      @media (prefers-reduced-motion: reduce) {
        .mid-ml-card { transition: none; }
        .mid-ml-spin { animation: none; }
      }
    `}</style>
  )
}
