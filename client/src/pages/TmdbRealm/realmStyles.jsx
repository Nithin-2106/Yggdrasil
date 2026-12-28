// Style values the realm's pieces share, built from its colours

export function createStyles({ C }) {
  return {
    shimmerBg: {
      background: `linear-gradient(110deg, ${C.surface} 30%, ${C.surfaceHover} 50%, ${C.surface} 70%)`,
      backgroundSize: '200% 100%', animation: 'shimmer 1.6s infinite',
    },
  }
}
