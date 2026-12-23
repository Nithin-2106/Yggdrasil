// The search field (with recent searches under it) and its button
import { useState } from 'react'
import { RecentMenu } from '../RecentSearches'
import { SearchIcon } from './SearchCards'
import { EASE } from './searchShared'
import { useRealm } from '../realmContext'
import { FONT } from '../fonts'

export default function SearchBar({ menu, query, setQuery, onKeyDown, kind, recent, loading, onSubmit, isCompact }) {
  const { C, Emblem, words } = useRealm()
  const [focused, setFocused]           = useState(false)
  const [btnHover, setBtnHover]         = useState(false)
  const fieldH = isCompact ? 50 : 52

  return (
    <div className="mid-section" role="search" style={{ display: 'flex', gap: isCompact ? 8 : 12, marginBottom: isCompact ? 28 : 36, alignItems: 'center' }}>
      <div {...menu.wrapProps} style={{ flex: 1, minWidth: 0, position: 'relative' }}>
        <span style={{
          position: 'absolute', left: isCompact ? 16 : 18, top: '50%',
          transform: 'translateY(-50%)', display: 'grid', placeItems: 'center',
          pointerEvents: 'none',
        }}>
          <SearchIcon size={17} color={focused ? C.primary : C.textMuted} />
        </span>
        <input
          type="search"
          aria-label={`Search ${kind === 'movie' ? words.films : words.seriesMany}`}
          enterKeyHint="search"
          value={query}
          onChange={e => setQuery(e.target.value)}
          onKeyDown={onKeyDown}
          aria-controls={menu.open ? menu.listId : undefined}
          autoComplete="off"
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          placeholder={`Search ${kind === 'movie' ? words.films : words.seriesMany}…`}
          style={{
            width: '100%', height: fieldH,
            padding: isCompact ? '0 16px 0 44px' : '0 20px 0 48px',
            borderRadius: 999,
            background: focused ? `rgba(${C.rgb.panel},0.95)` : `rgba(${C.rgb.glass},0.78)`,
            border: `1px solid ${focused ? C.primary + '88' : C.borderPrimary}`,
            boxShadow: focused ? `0 0 0 3px ${C.primary}1a, 0 0 22px ${C.primary}22` : 'inset 0 1px 0 rgba(255,255,255,0.04)',
            color: C.text,
            fontSize: isCompact ? 16 : 17,
            fontFamily: FONT.story, fontStyle: 'italic',
            outline: 'none',
            boxSizing: 'border-box',
          }}
        />
        {recent && <RecentMenu menu={menu} recent={recent.recent} forget={recent.forget} clear={recent.clear} />}
      </div>
      <button
        type="button"
        onClick={onSubmit}
        disabled={loading}
        onMouseEnter={() => setBtnHover(true)}
        onMouseLeave={() => setBtnHover(false)}
        style={{
          flexShrink: 0,
          display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 8,
          fontFamily: FONT.display, fontSize: isCompact ? 10.5 : 11.5, fontWeight: 700,
          letterSpacing: isCompact ? '0.14em' : '0.2em', textTransform: 'uppercase',
          color: C.bg,
          background: `linear-gradient(135deg, ${C.gold}, ${C.goldDeep})`,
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
        {!isCompact && <Emblem size={13} color={C.bg} strokeWidth={2.4} />}
        {loading ? 'Searching…' : 'Search'}
      </button>
    </div>
  )
}
