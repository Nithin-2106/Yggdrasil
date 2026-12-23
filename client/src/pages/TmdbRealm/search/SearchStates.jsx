// What Search shows besides results: no matches, a failed request, "Load
// more", and the prompt before the first search.
import { RuneStone, KnotRule } from '../ornaments'
import EmptyHint from '../EmptyHint'
import { SearchDiscover } from '../SearchExtras'
import { EASE } from './searchShared'
import { useRealm } from '../realmContext'
import { FONT } from '../fonts'

// ── Empty state ───────────────────────────────────────────────────────────────
export function EmptyResults({ query, filterLabel, film, isCompact, onShowAll, onSwitchKind }) {
  const { C, Emblem, Filigree, rune, words } = useRealm()
  return (
    <div style={{
      gridColumn: '1 / -1',
      position: 'relative', overflow: 'hidden',
      padding: isCompact ? '44px 20px' : '64px 32px',
      textAlign: 'center', borderRadius: 18,
      background: `radial-gradient(90% 80% at 50% 0%, ${C.primary}10, transparent 65%), linear-gradient(180deg, rgba(${C.rgb.raised},0.6), rgba(${C.rgb.panel},0.5))`,
      border: '1px solid rgba(255,255,255,0.07)',
      animation: `mid-rise .6s ${EASE} backwards`,
    }}>
      <Filigree color={C.gold} size={isCompact ? 11 : 14} opacity={0.5} />
      <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 14, marginBottom: 18 }}>
        <Emblem size={16} color={C.primary} strokeWidth={1.4} style={{ opacity: 0.5 }} />
        <RuneStone rune={rune} color={C.gold} size={isCompact ? 34 : 40} />
        <Emblem size={16} color={C.primary} strokeWidth={1.4} style={{ opacity: 0.5 }} />
      </div>
      <div style={{
        fontFamily: FONT.display, fontSize: isCompact ? 13 : 14, fontWeight: 700,
        letterSpacing: isCompact ? '0.18em' : '0.26em', color: C.text,
        textTransform: 'uppercase', marginBottom: 10,
      }}>
        {filterLabel ? 'No matches for this filter' : 'No results found'}
      </div>
      <div style={{ fontFamily: FONT.story, fontStyle: 'italic', fontSize: isCompact ? 16 : 18, color: C.textMuted, lineHeight: 1.5, overflowWrap: 'anywhere' }}>
        {filterLabel ? (
          <>No {filterLabel} {film ? words.films : words.seriesMany} among the results for <span style={{ color: C.primary }}>“{query}”</span> — try another filter</>
        ) : (
          <>No {film ? words.films : words.seriesMany} found for <span style={{ color: C.primary }}>“{query}”</span>. Check the spelling, or look among the {film ? 'series' : words.films} instead.</>
        )}
      </div>
      {filterLabel ? (
        <EmptyHint compact style={{ padding: '18px 0 0' }} action={{ label: 'Show all results', onClick: onShowAll }} />
      ) : (
        <EmptyHint
          compact style={{ padding: '18px 0 0' }}
          action={{ label: film ? 'Search series' : `Search ${words.films}`, onClick: onSwitchKind }}
          secondary={{ label: 'Open the Archive', to: `?page=Archive${film ? '&type=films' : ''}` }}
        />
      )}
    </div>
  )
}

// ── Error state (request failed — not the same as "no results") ─────────────
export function SearchError({ query, onRetry, isCompact }) {
  const { C, Filigree } = useRealm()
  return (
    <div role="alert" style={{
      gridColumn: '1 / -1', position: 'relative', overflow: 'hidden',
      padding: isCompact ? '40px 20px' : '56px 32px', textAlign: 'center', borderRadius: 18,
      background: `radial-gradient(90% 80% at 50% 0%, ${C.red}12, transparent 65%), linear-gradient(180deg, rgba(${C.rgb.raised},0.6), rgba(${C.rgb.panel},0.5))`,
      border: `1px solid ${C.red}33`,
      animation: `mid-rise .6s ${EASE} backwards`,
    }}>
      <Filigree color={C.red} size={isCompact ? 11 : 14} opacity={0.4} />
      <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 16 }}>
        <RuneStone rune="ᚺ" color={C.red} size={isCompact ? 34 : 40} />
      </div>
      <div style={{ fontFamily: FONT.display, fontSize: isCompact ? 13 : 14, fontWeight: 700, letterSpacing: isCompact ? '0.18em' : '0.26em', color: C.text, textTransform: 'uppercase', marginBottom: 10 }}>
        Search failed
      </div>
      <div style={{ fontFamily: FONT.story, fontStyle: 'italic', fontSize: isCompact ? 16 : 18, color: C.textMuted, lineHeight: 1.5, overflowWrap: 'anywhere', marginBottom: 18 }}>
        Couldn’t reach TMDB for <span style={{ color: C.primary }}>“{query}”</span>. Check your connection and try again.
      </div>
      <button type="button" onClick={onRetry} style={{
        fontFamily: FONT.display, fontSize: 11, fontWeight: 700, letterSpacing: '0.2em', textTransform: 'uppercase',
        color: C.bg, background: `linear-gradient(135deg, ${C.gold}, ${C.goldDeep})`, border: 'none', borderRadius: 999,
        padding: '0 28px', minHeight: 44, cursor: 'pointer', boxShadow: `0 0 18px ${C.gold}2e`,
      }}>Retry</button>
    </div>
  )
}

// Load more: further TMDB pages until total_pages is reached
export function LoadMore({ onLoadMore, moreLoading, moreFailed, isCompact }) {
  const { C, Emblem, words } = useRealm()
  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10, marginTop: isCompact ? 26 : 36 }}>
      {moreFailed && (
        <div role="alert" style={{ fontFamily: FONT.story, fontStyle: 'italic', fontSize: 16, color: C.textMuted }}>
          Couldn’t load more results.
        </div>
      )}
      <button
        type="button"
        onClick={onLoadMore}
        disabled={moreLoading}
        style={{
          display: 'inline-flex', alignItems: 'center', gap: 9,
          fontFamily: FONT.display, fontSize: 11, fontWeight: 700, letterSpacing: '0.2em', textTransform: 'uppercase',
          color: C.gold, background: C.goldSoft, border: `1px solid ${C.borderGold}`, borderRadius: 999,
          padding: '0 28px', minHeight: 44, cursor: moreLoading ? 'wait' : 'pointer',
          opacity: moreLoading ? 0.7 : 1,
        }}
      >
        <Emblem size={13} color={C.gold} strokeWidth={2} />
        {moreLoading ? words.loadingMore : moreFailed ? 'Retry' : 'Load more'}
      </button>
    </div>
  )
}

// Pre-search prompt, then what's trending and genre shortcuts
export function SearchPrompt({ kind, isCompact }) {
  const { C, Emblem, words } = useRealm()
  return (
    <>
      <div className="mid-section" style={{
        display: 'flex', flexDirection: 'column',
        alignItems: 'center', justifyContent: 'center', textAlign: 'center',
        gap: 14, padding: isCompact ? '4px 16px 30px' : '8px 16px 40px',
      }}>
        <Emblem size={isCompact ? 44 : 56} color={C.gold} strokeWidth={1} style={{ opacity: 0.45 }} />
        <div style={{ fontFamily: FONT.display, fontSize: isCompact ? 11 : 12, fontWeight: 600, letterSpacing: isCompact ? '0.22em' : '0.3em', color: C.textMuted, textTransform: 'uppercase' }}>
          {words.searchPrompt}
        </div>
        <KnotRule color={C.gold} style={{ width: 160, opacity: 0.4 }} />
        <div style={{ fontFamily: FONT.story, fontStyle: 'italic', fontSize: 15, color: C.textDim }}>Titles, actors and directors</div>
      </div>
      <SearchDiscover kind={kind} isCompact={isCompact} />
    </>
  )
}
