// client/src/pages/Alfheim/mylist/MyListStyles.jsx
// Hover, focus and motion rules for the table rows, cards and sort headers
import { C } from '../theme'

export default function MyListStyles() {
  return (
  <style>{`
    .alf-ml-th:hover { color: ${C.text} !important; }
    .alf-ml-th-hint { opacity: .35; transition: opacity .2s; }
    .alf-ml-th:hover .alf-ml-th-hint, .alf-ml-th:focus-visible .alf-ml-th-hint { opacity: 1; }
    .alf-ml-row:hover td, .alf-ml-row:focus-visible td, .alf-ml-row:focus-within td { background: rgba(21,32,57,0.55); }
    .alf-ml-row:hover .alf-ml-title, .alf-ml-row:focus-visible .alf-ml-title, .alf-ml-row:focus-within .alf-ml-title { color: ${C.text} !important; }
    .alf-ml-gem { opacity: .3; transition: opacity .25s; }
    .alf-ml-row:hover .alf-ml-gem, .alf-ml-row:focus-visible .alf-ml-gem, .alf-ml-row:focus-within .alf-ml-gem { opacity: 1; }
    .alf-root .alf-ml-link { border-radius: 10px; }
    .alf-root .alf-ml-cardlink:focus-visible { outline-offset: -2px; }
    .alf-ml-thumb img { transition: transform .5s cubic-bezier(.16,1,.3,1); }
    .alf-ml-row:hover .alf-ml-thumb img { transform: scale(1.08); }
    .alf-root .alf-ml-row:focus-visible { outline-offset: -2px; }
    .alf-ml-card { transition: transform .2s ease; }
    .alf-ml-card:active { transform: scale(.985); }
    .alf-ml-edit { transition: border-color .2s, background .2s, box-shadow .2s; }
    .alf-ml-edit:hover, .alf-ml-edit:focus-visible { border-color: ${C.gold} !important; background: ${C.goldSoft} !important; box-shadow: 0 0 14px ${C.gold}33; }
    .alf-ml-spin { animation: alf-ml-turn 6s linear infinite; }
    @keyframes alf-ml-turn { to { transform: rotate(360deg); } }
    @media (prefers-reduced-motion: reduce) {
      .alf-ml-card, .alf-ml-thumb img { transition: none; }
      .alf-ml-spin { animation: none; }
    }
  `}</style>
  )
}
