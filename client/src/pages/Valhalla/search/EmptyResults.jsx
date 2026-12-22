// client/src/pages/Valhalla/search/EmptyResults.jsx
import { Link } from 'react-router-dom'
import { C, FONT } from '../theme'
import { ShieldEmblem, Filigree, RuneStone } from '../ornaments'
import { pagePath } from '../links'
import { hintActionStyle } from '../uiShared'
import { EASE } from './searchModel'

// ── Empty state ───────────────────────────────────────────────────────────────
export default function EmptyResults({ query, isCompact, filter = 'All', hasMore = false, onShowAll }) {
  const typed = filter !== 'All'
  return (
    <div style={{
      gridColumn: '1 / -1',
      position: 'relative', overflow: 'hidden',
      padding: isCompact ? '44px 20px' : '64px 32px',
      textAlign: 'center', borderRadius: 18,
      background: `radial-gradient(90% 80% at 50% 0%, ${C.primary}10, transparent 65%), linear-gradient(180deg, rgba(26,18,14,0.6), rgba(16,11,8,0.5))`,
      border: '1px solid rgba(255,255,255,0.07)',
      animation: `val-rise .6s ${EASE} backwards`,
    }}>
      <Filigree color={C.gold} size={isCompact ? 11 : 14} opacity={0.5} />
      <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 14, marginBottom: 18 }}>
        <ShieldEmblem size={16} color={C.primary} strokeWidth={1.4} style={{ opacity: 0.5 }} />
        <RuneStone rune="ᛉ" color={C.gold} size={isCompact ? 34 : 40} />
        <ShieldEmblem size={16} color={C.primary} strokeWidth={1.4} style={{ opacity: 0.5 }} />
      </div>
      <div style={{
        fontFamily: FONT.display, fontSize: isCompact ? 13 : 14, fontWeight: 700,
        letterSpacing: isCompact ? '0.18em' : '0.26em', color: C.text,
        textTransform: 'uppercase', marginBottom: 10,
      }}>
        {typed ? `No ${filter} yet` : 'No results found'}
      </div>
      <div style={{ fontFamily: FONT.story, fontStyle: 'italic', fontSize: isCompact ? 16 : 18, color: C.textMuted, lineHeight: 1.5, overflowWrap: 'anywhere' }}>
        {typed ? (
          <>
            None of the results loaded so far for <span style={{ color: C.primary }}>“{query}”</span> are {filter}
            {hasMore ? ' — use Load more below to search further' : ''}
          </>
        ) : (
          <>No titles found for <span style={{ color: C.primary }}>“{query}”</span> — check the spelling, or try the English or romaji title</>
        )}
      </div>
      {typed && onShowAll ? (
        <button type="button" onClick={onShowAll} style={{ ...hintActionStyle, marginTop: 20 }}>Show all types</button>
      ) : (
        <Link to={pagePath('Archive')} style={{ ...hintActionStyle, marginTop: 20 }}>Open the Archive</Link>
      )}
    </div>
  )
}
