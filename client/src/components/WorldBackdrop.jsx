import './WorldBackdrop.css'

export const NAME_RUNES = 'ᛃ ᚷ ᚷ ᛞ ᚱ ᚨ ᛊ ᛁ ᛚ' // "Yggdrasil"
export const FUTHARK = 'ᚠ ᚢ ᚦ ᚨ ᚱ ᚲ ᚷ ᚹ · ᚺ ᚾ ᛁ ᛃ ᛇ ᛈ ᛉ ᛊ · ᛏ ᛒ ᛖ ᛗ ᛚ ᛜ ᛞ'

// Fixed, evenly scattered motes (no randomness during render).
const MOTES = Array.from({ length: 16 }, (_, i) => ({
  left: `${(i * 37 + 11) % 100}%`,
  '--d': `${16 + (i * 7) % 14}s`,
  '--w': `${-((i * 5.3) % 24)}s`,
  '--x': `${((i * 23) % 60) - 30}px`,
  '--s': (0.6 + ((i * 13) % 9) / 10).toFixed(2),
}))

// The blurred World Tree with turning rune rings and rising motes, fixed
// behind the page.
export default function WorldBackdrop() {
  return (
    <div className="wb-bg" aria-hidden="true">
      <img className="wb-bg-art" src="/landing/yggdrasil_blur.webp" alt="" />
      <div className="wb-bg-shade" />
      <div className="wb-bg-ring">
        <svg viewBox="0 0 200 200" className="wb-ring-a" style={{ transformOrigin: '50% 50%' }}>
          <defs><path id="wb-ring-a" d="M100 100m-92 0a92 92 0 1 1 184 0a92 92 0 1 1-184 0" /></defs>
          <circle cx="100" cy="100" r="97" />
          <circle cx="100" cy="100" r="87" />
          <text><textPath href="#wb-ring-a" textLength="570">{FUTHARK} · {FUTHARK} ·</textPath></text>
        </svg>
        <svg viewBox="0 0 200 200" className="wb-ring-b" style={{ transformOrigin: '50% 50%' }}>
          <defs><path id="wb-ring-b" d="M100 100m-70 0a70 70 0 1 1 140 0a70 70 0 1 1-140 0" /></defs>
          <circle cx="100" cy="100" r="74" />
          <text><textPath href="#wb-ring-b" textLength="435">{NAME_RUNES} · {NAME_RUNES} · {NAME_RUNES} ·</textPath></text>
        </svg>
      </div>
      <div className="wb-motes">{MOTES.map((s, i) => <i key={i} style={s} />)}</div>
    </div>
  )
}

// A gold knot for one corner of a panel: pos is tl, tr, bl or br.
export function Knot({ pos }) {
  return (
    <span className={`wb-knot ${pos}`} aria-hidden="true">
      <svg viewBox="0 0 30 30"><path d="M2 28V10C2 5 5 2 10 2h18" /><path d="M7 28V12c0-3 2-5 5-5h16" opacity=".55" /><circle cx="10" cy="10" r="2.2" /></svg>
    </span>
  )
}
