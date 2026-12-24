// client/src/pages/Valhalla/search/SearchBar.jsx
// The search field (with recent searches) and its Search button.
import { useState } from 'react'
import { C, FONT } from '../theme'
import { ShieldEmblem } from '../ornaments'
import { RecentSearchList } from '../ui'
import { useRecentDropdown } from '../uiShared'
import { EASE } from './searchModel'
import { SearchIcon } from './searchUi'

export default function SearchBar({ query, setQuery, submitSearch, recentSearches, loading, isCompact }) {
  const [focused, setFocused]           = useState(false)
  const [btnHover, setBtnHover]         = useState(false)
  // Focused and empty, the field offers the last few searches
  const rd = useRecentDropdown({
    recent: recentSearches.recent, forget: recentSearches.forget, clear: recentSearches.clear,
    query, onPick: q => { setQuery(q); submitSearch(q) },
  })

  const handleKeyDown = (e) => {
    if (e.nativeEvent.isComposing) return // Enter picks the word being typed
    if (rd.onKeyDown(e)) return
    if (e.key === 'Enter') submitSearch(query)
  }

  const fieldH = isCompact ? 50 : 52

  return (
    <div className="val-section" role="search" style={{ display: 'flex', gap: isCompact ? 8 : 12, marginBottom: isCompact ? 28 : 36, alignItems: 'center' }}>
      <div style={{ flex: 1, minWidth: 0, position: 'relative' }}>
        <span style={{
          position: 'absolute', left: isCompact ? 16 : 18, top: '50%',
          transform: 'translateY(-50%)', display: 'grid', placeItems: 'center',
          pointerEvents: 'none',
        }}>
          <SearchIcon size={17} color={focused ? C.primary : C.textMuted} />
        </span>
        <input
          type="search"
          aria-label="Search manga, manhwa or manhua title"
          enterKeyHint="search"
          autoComplete="off"
          {...rd.inputProps}
          value={query}
          onChange={e => setQuery(e.target.value)}
          onKeyDown={handleKeyDown}
          onFocus={() => { setFocused(true); rd.inputProps.onFocus() }}
          onBlur={() => { setFocused(false); rd.inputProps.onBlur() }}
          placeholder="Search for a manga, manhwa or manhua title…"
          style={{
            width: '100%', height: fieldH,
            padding: isCompact ? '0 16px 0 44px' : '0 20px 0 48px',
            borderRadius: 999,
            background: focused ? 'rgba(16,11,8,0.95)' : 'rgba(12,8,6,0.78)',
            border: `1px solid ${focused ? C.primary + '88' : C.borderPrimary}`,
            boxShadow: focused ? `0 0 0 3px ${C.primary}1a, 0 0 22px ${C.primary}22` : 'inset 0 1px 0 rgba(255,255,255,0.04)',
            color: C.text,
            fontSize: isCompact ? 16 : 17,
            fontFamily: FONT.story, fontStyle: 'italic',
            outline: 'none',
            boxSizing: 'border-box',
            textOverflow: 'ellipsis',
          }}
        />
        {rd.open && <RecentSearchList {...rd.listProps} style={{ left: 0, right: 'auto', width: 'min(360px, 100%)', maxWidth: '100%', zIndex: 20 }} />}
      </div>
      <button
        type="button"
        onClick={() => submitSearch(query)}
        disabled={loading}
        onMouseEnter={() => setBtnHover(true)}
        onMouseLeave={() => setBtnHover(false)}
        style={{
          flexShrink: 0,
          display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 8,
          fontFamily: FONT.display, fontSize: isCompact ? 10.5 : 11.5, fontWeight: 700,
          letterSpacing: isCompact ? '0.14em' : '0.2em', textTransform: 'uppercase',
          color: C.bg,
          background: `linear-gradient(135deg, ${C.gold}, #D9A84E)`,
          border: 'none', borderRadius: 999,
          padding: isCompact ? '0 18px' : '0 30px',
          height: fieldH, minWidth: isCompact ? 0 : 140,
          boxShadow: `0 6px 20px rgba(0,0,0,0.45), 0 0 18px ${C.gold}2e, inset 0 1px 0 rgba(255,255,255,0.35)`,
          cursor: loading ? 'wait' : 'pointer',
          whiteSpace: 'nowrap',
          opacity: loading ? 0.65 : 1,
          transform: btnHover && !loading ? 'translateY(-2px)' : 'none',
          transition: `transform .3s ${EASE}, opacity .2s`,
        }}
      >
        {!isCompact && <ShieldEmblem size={13} color={C.bg} strokeWidth={2.4} />}
        {loading ? 'Searching…' : 'Search'}
      </button>
    </div>
  )
}
