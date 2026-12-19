// client/src/pages/Valhalla/mylist/MyListStyles.jsx
// Hover, focus and motion rules for My List's rows, cards and buttons
// (inline styles can't express :hover, :has or reduced motion).
import { C } from '../theme'

export default function MyListStyles() {
  return (
      <style>{`
        .val-ml-th:hover { color: ${C.text} !important; }
        .val-ml-th-hint { opacity: .35; transition: opacity .2s; }
        .val-ml-th:hover .val-ml-th-hint, .val-ml-th:focus-visible .val-ml-th-hint { opacity: 1; }
        .val-ml-row:hover td, .val-ml-row:focus-visible td, .val-ml-row:has(.val-ml-link:focus-visible) td { background: rgba(38,26,19,0.55); }
        .val-ml-row:hover .val-ml-title, .val-ml-row:focus-visible .val-ml-title, .val-ml-row:has(.val-ml-link:focus-visible) .val-ml-title { color: ${C.text} !important; }
        .val-ml-link::after { content: ''; position: absolute; inset: 0; }
        .val-root .val-ml-link:focus-visible { outline: none; }
        .val-root .val-ml-row:has(.val-ml-link:focus-visible) td:first-child { box-shadow: inset 2px 0 0 ${C.gold}; }
        .val-ml-gem { opacity: .3; transition: opacity .25s; }
        .val-ml-row:hover .val-ml-gem, .val-ml-row:focus-visible .val-ml-gem, .val-ml-row:has(.val-ml-link:focus-visible) .val-ml-gem { opacity: 1; }
        .val-ml-thumb img { transition: transform .5s cubic-bezier(.16,1,.3,1); }
        .val-ml-row.is-link:hover .val-ml-thumb img { transform: scale(1.08); }
        .val-ml-edit { transition: background .2s, border-color .2s, box-shadow .2s; }
        .val-ml-edit:hover { background: ${C.goldSoft} !important; border-color: ${C.gold}aa !important; box-shadow: 0 0 14px ${C.gold}33; }
        .val-root .val-ml-row:focus-visible { outline-offset: -2px; }
        .val-ml-card { transition: transform .2s ease; }
        .val-ml-card:active:not(:has(.val-ml-edit:active)) { transform: scale(.985); }
        .val-root .val-ml-card:has(.val-ml-card-link:focus-visible) { outline: 2px solid var(--val-gold); outline-offset: 3px; }
        .val-root .val-ml-card-link:focus-visible { outline: none; }
        .val-ml-spin { animation: val-ml-turn 6s linear infinite; }
        @keyframes val-ml-turn { to { transform: rotate(360deg); } }
        @media (prefers-reduced-motion: reduce) {
          .val-ml-card, .val-ml-thumb img { transition: none; }
          .val-ml-spin { animation: none; }
        }
      `}</style>
  )
}
