// client/src/pages/Alfheim/browse/BrowseEnd.jsx
// Below the grid: nothing found, Show more (or its failure) and the end
import { C, FONT } from '../theme'
import { ElvenStar, Filigree } from '../ornaments'
import { InlineError } from '../feedback'
import { isOffline } from './browseLoader'
import { tinyLabel } from './styles'
import { Spinner } from './controls'

export default function BrowseEnd({ status, count, exhausted, more, canLoadMore, filtered, clearFilters, loadMore, isCompact }) {
  return (
    <>
      {/* ── Empty state ── */}
      {status === 'ready' && count === 0 && exhausted && (
        <div style={{
          position: 'relative', borderRadius: 16,
          padding: isCompact ? '48px 20px' : '64px 24px', textAlign: 'center',
          background: 'linear-gradient(180deg, rgba(21,32,57,0.5), rgba(14,21,38,0.4))',
          border: `1px dashed ${C.borderGold}`,
          display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 14,
        }}>
          <Filigree color={C.gold} size={12} opacity={0.45} />
          <ElvenStar size={44} color={C.gold} strokeWidth={1} style={{ opacity: 0.55 }} />
          <div style={{ fontFamily: FONT.story, fontStyle: 'italic', fontSize: isCompact ? 18 : 20, color: C.textMuted, lineHeight: 1.4 }}>
            No tales shine beneath these stars.
          </div>
          <div style={{ ...tinyLabel, color: C.textDim, letterSpacing: '0.22em' }}>
            No titles found for this combination
          </div>
          {filtered && (
            <button
              type="button"
              onClick={clearFilters}
              style={{
                display: 'inline-flex', alignItems: 'center', gap: 8, marginTop: 4,
                fontFamily: FONT.display, fontSize: 11, fontWeight: 600, letterSpacing: '0.2em', textTransform: 'uppercase',
                color: C.gold, background: 'rgba(242,207,126,0.06)',
                border: `1px solid ${C.borderGold}`, borderRadius: 999,
                padding: '0 22px', minHeight: 44, cursor: 'pointer',
              }}
            >
              <ElvenStar size={13} color={C.gold} strokeWidth={1.8} />
              Clear filters
            </button>
          )}
        </div>
      )}

      {/* ── Show more / its failure / the end. overflow-anchor: none keeps
          the browser from scrolling to follow this button as cards are
          added above it ── */}
      <div style={{ overflowAnchor: 'none' }}>
        {canLoadMore && more === 'error' && (
          <InlineError
            message={isOffline() ? 'You’re offline. Connect to load more titles.' : 'Couldn’t load more titles from AniList.'}
            onRetry={loadMore}
            style={{ margin: '0 0 64px' }}
          />
        )}

        {canLoadMore && more !== 'error' && (
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10, padding: '8px 0 64px' }}>
            <button
              type="button"
              className="alf-br-more"
              onClick={loadMore}
              disabled={more === 'loading'}
              aria-busy={more === 'loading'}
              style={{
                display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 10,
                minHeight: 48, minWidth: isCompact ? '100%' : 240, padding: '0 28px', boxSizing: 'border-box',
                borderRadius: 999, cursor: more === 'loading' ? 'progress' : 'pointer',
                fontFamily: FONT.display, fontSize: 11.5, fontWeight: 700, letterSpacing: '0.22em', textTransform: 'uppercase',
                color: C.gold, background: 'linear-gradient(180deg, rgba(21,32,57,0.8), rgba(14,21,38,0.7))',
                border: `1px solid ${C.gold}66`,
                boxShadow: '0 10px 28px rgba(0,0,0,0.35)',
                WebkitTapHighlightColor: 'transparent', touchAction: 'manipulation',
              }}
            >
              {more === 'loading' ? <Spinner /> : <ElvenStar size={14} color={C.gold} strokeWidth={1.8} />}
              {more === 'loading' ? 'Loading…' : count === 0 ? 'Look further' : 'Show more'}
            </button>
          </div>
        )}

        {status === 'ready' && exhausted && count > 0 && (
          <div style={{
            display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10,
            padding: '28px 0 64px', textAlign: 'center',
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 14, width: '100%', maxWidth: 360 }}>
              <span aria-hidden="true" style={{ flex: 1, height: 1, background: `linear-gradient(90deg, transparent, ${C.gold}66)` }} />
              <ElvenStar size={22} color={C.gold} strokeWidth={1.3} style={{ opacity: 0.8 }} />
              <span aria-hidden="true" style={{ flex: 1, height: 1, background: `linear-gradient(270deg, transparent, ${C.gold}66)` }} />
            </div>
            <div style={{ fontFamily: FONT.story, fontStyle: 'italic', fontSize: 17, color: C.textMuted }}>
              Here ends the realm.
            </div>
          </div>
        )}
      </div>
    </>
  )
}
