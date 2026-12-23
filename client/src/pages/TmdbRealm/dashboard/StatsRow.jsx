import { StatsGrid, StatCard } from '../../../components/dashboard/DashUI'
import { useRealm } from '../realmContext'

// ── 1. STATS ROW ──────────────────────────────────────────────────────────────
export default function StatsRow({ dramas, loading, isCompact }) {
  const { C, STATUS_COLOR, myRatingColor, rune } = useRealm()
  const rated = dramas.filter(d => d.rating)
  const avgRating = rated.length
    ? (rated.reduce((s, d) => s + d.rating, 0) / rated.length).toFixed(1)
    : '—'

  return (
    <StatsGrid isCompact={isCompact}>
      <StatCard label="Total"         value={dramas.length}                                          color={C.primary}                     rune={rune} loading={loading} isCompact={isCompact} />
      <StatCard label="Watching"      value={dramas.filter(d => d.status === 'Watching').length}      color={STATUS_COLOR.Watching}         rune="ᚹ" loading={loading} isCompact={isCompact} />
      <StatCard label="Completed"     value={dramas.filter(d => d.status === 'Completed').length}     color={STATUS_COLOR.Completed}        rune="ᚲ" loading={loading} isCompact={isCompact} />
      <StatCard label="Plan to Watch" value={dramas.filter(d => d.status === 'Plan to Watch').length} color={STATUS_COLOR['Plan to Watch']} rune="ᛈ" loading={loading} isCompact={isCompact} />
      <StatCard label="On Hold"       value={dramas.filter(d => d.status === 'On Hold').length}       color={STATUS_COLOR['On Hold']}       rune="ᛁ" loading={loading} isCompact={isCompact} />
      <StatCard label="Dropped"       value={dramas.filter(d => d.status === 'Dropped').length}       color={STATUS_COLOR.Dropped}          rune="ᛞ" loading={loading} isCompact={isCompact} />
      <StatCard label="Avg Rating"    value={avgRating}                                               color={rated.length ? myRatingColor(avgRating) : C.gold}                        rune="★" loading={loading} isCompact={isCompact} wide={isCompact} />
    </StatsGrid>
  )
}
