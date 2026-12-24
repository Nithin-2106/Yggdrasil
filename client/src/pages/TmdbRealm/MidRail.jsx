// Small building blocks shared by the TMDB realms' sections: a horizontal
// rail of poster cards (Coming soon, a person's "Known for",
// Info recommendations, Search's trending row), its header, skeleton and
// error notice. Every card is a real link to the title's Info page, so the
// app-wide hover preview, middle-click and "open in new tab" all work.
import { RuneStone, KnotRule } from './ornaments'
import InfoLink from './InfoLink'
import { itemTitle, itemDate, cardLabel } from './entryShared'
import { tmdbPosterProps } from '../../utils/display'
import { useMyList } from './myListStore'
import { ListStatusChip } from './ListChips'
import SharedRail from '../../components/Rail'
import { useRealm } from './realmContext'
import { FONT } from './fonts'

const CARD = { compact: { w: 124, h: 178 }, full: { w: 156, h: 225 } }


// ── Header ────────────────────────────────────────────────────────────────────
export function RailHeader({ title, rune, count, action, sub, isCompact, as: Tag = 'h2', id }) {
  const { C } = useRealm()
  return (
    <div style={{ marginBottom: isCompact ? 12 : 18 }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: isCompact ? 8 : 14 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: isCompact ? 10 : 14, minWidth: 0 }}>
          {rune && <RuneStone rune={rune} color={C.gold} size={isCompact ? 26 : 30} />}
          <div style={{ minWidth: 0 }}>
            <Tag id={id} style={{
              fontFamily: FONT.display, fontSize: 15, fontWeight: 700,
              letterSpacing: 'min(0.24em, var(--ls-max))', color: C.text, margin: 0,
              textTransform: 'uppercase', overflowWrap: 'anywhere',
            }}>{title}</Tag>
            {sub && <div style={{ marginTop: 3, fontFamily: FONT.story, fontStyle: 'italic', fontSize: isCompact ? 14 : 15, color: C.textMuted }}>{sub}</div>}
          </div>
          {count > 0 && (
            <span style={{
              fontSize: 'max(11px, var(--fs-min))', color: C.primary, fontFamily: FONT.display, fontWeight: 600, flexShrink: 0,
              border: `1px solid ${C.primary}44`, padding: '2px 9px', borderRadius: 999, background: C.primarySoft,
            }}>{count}</span>
          )}
        </div>
        {action}
      </div>
      <KnotRule color={C.gold} style={{ marginTop: 10 }} />
    </div>
  )
}

// ── Rail ──────────────────────────────────────────────────────────────────────
export function Rail({ children, isCompact, label, bleed }) {
  const { C } = useRealm()
  return <SharedRail bleed={bleed} label={label} colors={{ C, glass: C.rgb.glass }} style={{ gap: isCompact ? 10 : 16 }}>{children}</SharedRail>
}

// ── Poster card ───────────────────────────────────────────────────────────────
// `item`: a TMDB list item; `kind` 'tv' | 'movie'. `badge` sits on the poster
// (top right), `sub` replaces the year/origin line.
export function PosterCard({ item, kind = 'tv', isCompact, badge, sub, note, width, showType = true }) {
  const { C, TYPE_COLOR, Emblem, Filigree, typeLabel, realmType, words, hasOrigin } = useRealm()
  const myList = useMyList()
  const entry = myList.find(kind, item.id)
  const size = isCompact ? CARD.compact : CARD.full
  const w = width || size.w
  const title = itemTitle(item)
  const year = itemDate(item).slice(0, 4)
  const type = realmType(item)
  const tColor = TYPE_COLOR[type] || C.primary
  const rating = item.vote_count >= 5 && item.vote_average > 0 ? item.vote_average.toFixed(1) : null
  return (
    <div className="mid-pcard mid-pcard-lift" style={{ position: 'relative', flexShrink: 0, width: w, '--pc': tColor }}>
      <InfoLink id={item.id} kind={kind} aria-label={note ? `${cardLabel(title, entry)}, ${note}` : cardLabel(title, entry)} style={{ width: w, borderRadius: 12 }}>
        <div className="mid-pcard-art" data-rail-art="" style={{
          position: 'relative', width: w, aspectRatio: '2 / 3', borderRadius: 12, overflow: 'hidden',
          background: C.surface, border: '1px solid rgba(255,255,255,0.07)', boxShadow: '0 8px 22px rgba(0,0,0,0.45)',
        }}>
          {item.poster_path
            ? <img {...tmdbPosterProps(item.poster_path, `${w}px`)} alt="" loading="lazy" decoding="async" style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
            : <div style={{ width: '100%', height: '100%', display: 'grid', placeItems: 'center' }}><Emblem size={28} color={C.textDim} strokeWidth={1.2} /></div>}
          <div aria-hidden="true" style={{ position: 'absolute', inset: 0, background: `linear-gradient(180deg, rgba(${C.rgb.shade},0.45), transparent 28%, transparent 62%, rgba(${C.rgb.shade},0.75))` }} />
          {showType && type && (
            <span aria-hidden="true" style={{ ...chip(tColor, C), top: 7, left: 7 }}>{typeLabel(type, true)}</span>
          )}
          {badge && <span style={{ ...chip(C.gold, C), bottom: 7, right: 7, fontSize: 'max(9.5px, var(--fs-badge))' }}>{badge}</span>}
          {!badge && rating && <span aria-hidden="true" style={{ ...chip(C.gold, C), bottom: 7, right: 7, fontWeight: 700 }}>★ {rating}</span>}
          <ListStatusChip entry={entry} compact mark={!isCompact} style={isCompact ? { top: showType && type ? 30 : 7, left: 7 } : { bottom: 7, left: 7 }} />
          <span className="mid-pcard-glow" aria-hidden="true" />
          <span className="mid-pcard-corners" aria-hidden="true"><Filigree color={tColor} size={isCompact ? 10 : 13} opacity={0.9} /></span>
        </div>
        <div style={{ marginTop: 8, padding: '0 2px' }}>
          <div className="mid-pcard-title" style={{
            fontSize: isCompact ? 13 : 13, fontWeight: 600, color: C.textMuted, lineHeight: 1.35,
            overflow: 'hidden', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflowWrap: 'anywhere',
          }}>{title}</div>
          <div style={{ marginTop: 4, fontSize: 'max(11px, var(--fs-min))', color: C.textDim, lineHeight: 1.35, overflowWrap: 'anywhere' }}>
            {sub ?? [year, hasOrigin && kind === 'movie' ? words.film : null].filter(Boolean).join(' · ')}
          </div>
        </div>
      </InfoLink>
    </div>
  )
}

const chip = (color, C) => ({
  position: 'absolute', padding: '2px 7px', borderRadius: 999, background: C.veil, border: `1px solid ${color}66`,
  fontSize: 'max(8.5px, var(--fs-badge))', letterSpacing: 'min(0.12em, var(--ls-max))', color, fontFamily: FONT.display, fontWeight: 600, lineHeight: 1.3, whiteSpace: 'nowrap',
  maxWidth: 'calc(100% - 14px)', overflow: 'hidden', textOverflow: 'ellipsis', boxSizing: 'border-box',
})

export function CardSkeleton({ isCompact, width }) {
  const { C } = useRealm()
  const { shimmerBg } = useRealm().styles
  const w = width || (isCompact ? CARD.compact : CARD.full).w
  return (
    <div aria-hidden="true" style={{ flexShrink: 0, width: w, display: 'flex', flexDirection: 'column', gap: 8 }}>
      <div data-rail-art style={{ width: w, aspectRatio: '2 / 3', borderRadius: 12, ...shimmerBg }} />
      <div style={{ height: 11, width: '80%', borderRadius: 4, background: C.surface }} />
      <div style={{ height: 9, width: '45%', borderRadius: 4, background: C.surface }} />
    </div>
  )
}

// ── Notices ───────────────────────────────────────────────────────────────────
export function Notice({ text, onRetry, tone = 'error' }) {
  const { C } = useRealm()
  const color = tone === 'error' ? C.red : C.gold
  return (
    <div role={tone === 'error' ? 'alert' : 'status'} style={{
      display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap',
      gap: 12, padding: '12px 16px', borderRadius: 14, minWidth: 0,
      background: `linear-gradient(90deg, ${color}12, rgba(${C.rgb.panel},0.55) 60%)`,
      border: `1px solid ${color}33`,
    }}>
      <span style={{ fontFamily: FONT.story, fontStyle: 'italic', fontSize: 16, color: C.textMuted, minWidth: 0 }}>{text}</span>
      {onRetry && (
        <button type="button" onClick={onRetry} style={{
          fontFamily: FONT.display, fontSize: 'max(10.5px, var(--fs-min))', fontWeight: 600, letterSpacing: 'min(0.2em, var(--ls-max))',
          color: C.gold, background: C.goldSoft, border: `1px solid ${C.borderGold}`,
          borderRadius: 999, padding: '0 18px', minHeight: 44, cursor: 'pointer', flexShrink: 0,
        }}>RETRY</button>
      )}
    </div>
  )
}

