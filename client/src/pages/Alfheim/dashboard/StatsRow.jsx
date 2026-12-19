import { StatsGrid, StatCard } from '../../../components/dashboard/DashUI'
import { ratingColor } from '../../../utils/display'
import { C, STATUS_COLOR } from '../theme'

// ── 1. STATS ROW ──────────────────────────────────────────────────────────────
export default function StatsRow({ anime, isCompact, loading }) {
  const rated = anime.filter(a => a.rating)
  const avgRating = rated.length
    ? (rated.reduce((s, a) => s + a.rating, 0) / rated.length).toFixed(1)
    : '—'

  return (
    <StatsGrid isCompact={isCompact}>
      <StatCard label="Total"         value={anime.length}                                          color={C.primary}                 rune="ᚨ" isCompact={isCompact} loading={loading} />
      <StatCard label="Watching"      value={anime.filter(a => a.status === 'Watching').length}      color={STATUS_COLOR.Watching}      rune="ᚹ" isCompact={isCompact} loading={loading} />
      <StatCard label="Completed"     value={anime.filter(a => a.status === 'Completed').length}     color={STATUS_COLOR.Completed}     rune="ᚲ" isCompact={isCompact} loading={loading} />
      <StatCard label="Plan to Watch" value={anime.filter(a => a.status === 'Plan to Watch').length} color={STATUS_COLOR['Plan to Watch']} rune="ᛈ" isCompact={isCompact} loading={loading} />
      <StatCard label="On Hold"       value={anime.filter(a => a.status === 'On Hold').length}       color={STATUS_COLOR['On Hold']}    rune="ᚺ" isCompact={isCompact} loading={loading} />
      <StatCard label="Dropped"       value={anime.filter(a => a.status === 'Dropped').length}       color={STATUS_COLOR.Dropped}       rune="ᛞ" isCompact={isCompact} loading={loading} />
      <StatCard label="Avg Rating"    value={avgRating}                                              color={ratingColor(rated.length ? avgRating : null) || C.gold}                    rune="★" isCompact={isCompact} wide={isCompact} loading={loading} />
    </StatsGrid>
  )
}
