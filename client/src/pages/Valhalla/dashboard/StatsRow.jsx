import { StatsGrid, StatCard } from '../../../components/dashboard/DashUI'
import { C, STATUS_COLOR } from '../theme'
import { myRatingColor } from '../entryStatus'

// ── 1. STATS ROW ──────────────────────────────────────────────────────────────
export default function StatsRow({ manga, loading, isCompact }) {
  const rated = manga.filter(m => m.rating)
  const avgRating = rated.length
    ? (rated.reduce((s, m) => s + m.rating, 0) / rated.length).toFixed(1)
    : '—'
  // While the list loads, show dashes rather than zeros, so the counters
  // don't roll down to 0 and back up again
  const count = status => (loading ? '—' : manga.filter(m => m.status === status).length)

  return (
    <StatsGrid isCompact={isCompact}>
      <StatCard label="Total"        value={loading ? '—' : manga.length}                                         color={C.primary}                    rune="ᚨ" isCompact={isCompact} />
      <StatCard label="Reading"      value={count('Reading')}      color={STATUS_COLOR.Reading}         rune="ᚹ" isCompact={isCompact} />
      <StatCard label="Completed"    value={count('Completed')}    color={STATUS_COLOR.Completed}       rune="ᚲ" isCompact={isCompact} />
      <StatCard label="Plan to Read" value={count('Plan to Read')} color={STATUS_COLOR['Plan to Read']} rune="ᛈ" isCompact={isCompact} />
      <StatCard label="On Hold"      value={count('On Hold')}      color={STATUS_COLOR['On Hold']}      rune="ᛁ" isCompact={isCompact} />
      <StatCard label="Dropped"      value={count('Dropped')}      color={STATUS_COLOR.Dropped}         rune="ᛞ" isCompact={isCompact} />
      <StatCard label="Avg Rating"   value={loading ? '—' : avgRating}                                             color={rated.length ? myRatingColor(avgRating) : C.gold} rune="★" isCompact={isCompact} wide={isCompact} />
    </StatsGrid>
  )
}
