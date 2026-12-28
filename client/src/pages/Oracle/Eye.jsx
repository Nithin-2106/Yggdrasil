// The Oracle's sign: the eye Odin left in Mimir's well
export default function Eye({ size = 24, color = 'currentColor', strokeWidth = 1.6 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" style={{ fill: 'none', stroke: color, strokeWidth }} aria-hidden="true">
      <path d="M2 12C7 5 17 5 22 12C17 19 7 19 2 12Z" /><circle cx="12" cy="12" r="3.4" /><path d="M12 1.500v3M12 19.500v3" />
    </svg>
  )
}
