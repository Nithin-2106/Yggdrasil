// How many people recommend a title, on its poster in "You may also like"
export default function Votes({ n, who, C, color, font }) {
  return (
    <span title={n === 1 ? `1 ${who} recommends this` : `${n} ${who}s recommend this`} style={{ position: 'absolute', bottom: 8, right: 8, zIndex: 2, display: 'inline-flex', alignItems: 'center', gap: 4, padding: '3px 8px', borderRadius: 999, background: C.veil, border: `1px solid ${color}66`, color, fontFamily: font, fontSize: 'max(10px, var(--fs-min))', fontWeight: 700 }}>
      <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M7 11v9H4v-9h3zM7 11l4-8a2 2 0 0 1 3 2l-1 5h6a2 2 0 0 1 2 2.3l-1.2 6A2 2 0 0 1 17.8 20H7" />
      </svg>
      {n.toLocaleString()}
    </span>
  )
}
