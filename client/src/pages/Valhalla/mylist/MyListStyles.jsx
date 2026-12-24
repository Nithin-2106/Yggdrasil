// client/src/pages/Valhalla/mylist/MyListStyles.jsx
// Hover, focus and motion rules for My List's rows, cards and buttons
// (inline styles can't express :hover, :has or reduced motion).
import { useCalmScroll } from '../../../hooks/useCalmScroll'
import { C } from '../theme'

export default function MyListStyles() {
  useCalmScroll()
  return (
      <style>{`
        :root:not([data-scrolling]) .val-ml-row:hover td, .val-ml-row:has(.val-ml-link:focus-visible) td { background: rgba(38,26,19,0.55); }
        :root:not([data-scrolling]) .val-ml-row:hover .val-ml-title, .val-ml-row:has(.val-ml-link:focus-visible) .val-ml-title { color: ${C.text} !important; }
        .val-ml-link::after { content: ''; position: absolute; inset: 0; }
        .val-root .val-ml-link:focus-visible { outline: none; }
        .val-root .val-ml-row:has(.val-ml-link:focus-visible) td:first-child { box-shadow: inset 2px 0 0 ${C.gold}; }
        .val-ml-gem { opacity: .3; transition: opacity .25s; }
        :root:not([data-scrolling]) .val-ml-row:hover .val-ml-gem, .val-ml-row:has(.val-ml-link:focus-visible) .val-ml-gem { opacity: 1; }
        :root:not([data-scrolling]) .val-ml-row.is-link:hover .val-ml-thumb { border-color: ${C.gold}99 !important; } /* zooming the cover made long lists scroll badly */
        .val-ml-edit { transition: background .2s, border-color .2s, box-shadow .2s; }
        .val-ml-edit:hover { background: ${C.goldSoft} !important; border-color: ${C.gold}aa !important; box-shadow: 0 0 14px ${C.gold}33; }
        .val-ml-card { transition: transform .2s ease; }
        .val-ml-card:active:not(:has(.val-ml-edit:active)) { transform: scale(.985); }
        .val-root .val-ml-card:has(.val-ml-card-link:focus-visible) { outline: 2px solid var(--val-gold); outline-offset: 3px; }
        .val-root .val-ml-card-link:focus-visible { outline: none; }
        .val-ml-spin { animation: val-ml-turn 6s linear infinite; }
        @keyframes val-ml-turn { to { transform: rotate(360deg); } }
        @media (prefers-reduced-motion: reduce) {
          .val-ml-card { transition: none; }
          .val-ml-spin { animation: none; }
        }
      `}</style>
  )
}
