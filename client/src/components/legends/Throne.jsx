/** The sign of Legends: the back of a high seat, under its gable */
export const Throne = ({ size = 18, color = 'currentColor', strokeWidth = 1.6, style }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" style={{ flexShrink: 0, fill: 'none', stroke: color, strokeWidth, strokeLinecap: 'round', strokeLinejoin: 'round', ...style }} aria-hidden="true"><path d="M6 21V8.500L12 3l6 5.500V21M6 14.500h12M9 14.500V10.500a3 3 0 0 1 6 0v4M3.500 9.500 12 1.800l8.500 7.700" /></svg>
)
