// client/src/pages/Alfheim/entry/EntryModalStyles.jsx
// The form's scrollbar, number inputs and the touch rating slider
import { C } from '../theme'

export default function EntryModalStyles() {
  return (
    <style>{`
      .alf-modal input[type=number]::-webkit-inner-spin-button,
      .alf-modal input[type=number]::-webkit-outer-spin-button { -webkit-appearance: none; margin: 0; }
      .alf-modal::-webkit-scrollbar { width: 6px; }
      .alf-modal::-webkit-scrollbar-thumb { background: rgba(242,207,126,.25); border-radius: 6px; }
      @media (hover: hover) { .alf-rating-clear:hover { color: ${C.red} !important; } }
      .alf-rating-range { -webkit-appearance: none; appearance: none; display: block; width: 100%; height: 44px; margin: 0; background: transparent; cursor: pointer; touch-action: pan-y; }
      .alf-rating-range:focus { outline: none; }
      .alf-rating-range:focus-visible { outline: 2px solid ${C.gold}; outline-offset: 2px; border-radius: 8px; }
      .alf-rating-range::-webkit-slider-runnable-track { height: 8px; border-radius: 8px; background: linear-gradient(90deg, var(--alf-rate) var(--alf-fill), rgba(255,255,255,0.08) var(--alf-fill)); }
      .alf-rating-range::-moz-range-track { height: 8px; border-radius: 8px; background: rgba(255,255,255,0.08); }
      .alf-rating-range::-moz-range-progress { height: 8px; border-radius: 8px; background: var(--alf-rate); }
      .alf-rating-range::-webkit-slider-thumb { -webkit-appearance: none; width: 30px; height: 30px; margin-top: -11px; border-radius: 50%; background: ${C.surfaceHover}; border: 2px solid var(--alf-rate); box-shadow: 0 0 14px var(--alf-rate); }
      .alf-rating-unrated::-webkit-slider-thumb { opacity: 0; }
      .alf-rating-unrated::-moz-range-thumb { opacity: 0; }
      .alf-rating-range::-moz-range-thumb { width: 26px; height: 26px; border-radius: 50%; background: ${C.surfaceHover}; border: 2px solid var(--alf-rate); box-shadow: 0 0 14px var(--alf-rate); }
    `}</style>
  )
}
