// client/src/pages/Alfheim/mylist/rows.jsx
// The desktop table's header cells and rows, and the phone cards
import { Link } from 'react-router-dom'
import { C, FONT, FORMAT_COLOR, STATUS_COLOR } from '../theme'
import { ElvenStar } from '../ornaments'
import { infoTo, linkReset } from '../infoLink'
import { storedAnilistPosterProps, ratingLabel } from '../../../utils/display'
import { SyncMarker } from '../SyncMarker'
import RelativeDate from '../RelativeDate'
import { TagLine } from '../../../components/Tags'
import { themeVars } from '../../../components/featureTheme'
import { DEFAULT_CHAIN, dirLabel, formatDate, scoreColor, progressText, editTarget } from './listConfig'
import { ArrowIcon, SortBothIcon, RewatchIcon, StarIcon, CalendarIcon } from './icons'
import {
  EditButton, StatusChip, FormatBadge, PosterBadge, ScoreDisplay, WatchCountDisplay,
  ProgressBar, ProgressCell, LevelBadge, AddedCell,
} from './cells'

const placeholder = (size = 18) => (
  <div style={{
    width: '100%', height: '100%', display: 'grid', placeItems: 'center',
    background: `radial-gradient(circle at 50% 40%, ${C.surfaceHover}, ${C.bg})`,
  }}>
    <ElvenStar size={size} color={C.textDim} strokeWidth={1.2} />
  </div>
)

// ── Table header cell ─────────────────────────────────────────────────────────
export function HeaderCell({ col, chain, onSort }) {
  const level    = col.sortable ? chain.findIndex(s => s.key === col.key) : -1
  const isActive = level >= 0
  const sortDir  = isActive ? chain[level].dir : null
  // aria-sort belongs on the primary sort column only
  const ariaSort = col.sortable ? (level === 0 ? (sortDir === 'asc' ? 'ascending' : 'descending') : 'none') : undefined
  const showLevel = isActive && chain.length > 1
  const labelStyle = {
    fontFamily: FONT.display, fontSize: 10, letterSpacing: '0.12em', fontWeight: 700, textTransform: 'uppercase',
    whiteSpace: 'nowrap',
  }

  return (
    <th
      scope="col"
      aria-sort={ariaSort}
      style={{
        width: col.width, padding: 0, textAlign: col.align,
        borderBottom: `1px solid ${isActive ? C.gold + '66' : C.borderGold}`,
        background: isActive ? `linear-gradient(180deg, transparent, ${C.goldSoft})` : 'transparent',
      }}
    >
      {col.sortable ? (
        <button
          type="button"
          className="alf-ml-th"
          onClick={() => onSort(col.key)}
          aria-label={isActive
            ? `${col.label}: ${showLevel ? `sort level ${level + 1}, ` : ''}${dirLabel(col.key, sortDir)}. Activate to reverse.`
            : `Sort by ${col.label}${chain.length === 1 && chain[0].key === DEFAULT_CHAIN[0].key && chain[0].dir === DEFAULT_CHAIN[0].dir ? '' : ', added as the next level'}`}
          title={isActive ? `${dirLabel(col.key, sortDir)} (click to reverse)` : 'Click to sort; click another column to sort within it'}
          style={{
            ...labelStyle,
            width: '100%', minHeight: 50, padding: '0 12px',
            display: 'flex', alignItems: 'center', gap: 6,
            justifyContent: col.align === 'center' ? 'center' : 'flex-start',
            color: isActive ? C.gold : C.textMuted,
            background: 'transparent', border: 'none', cursor: 'pointer',
          }}
        >
          {col.label}
          <span className={isActive ? undefined : 'alf-ml-th-hint'} style={{ display: 'inline-flex', alignItems: 'center', gap: 3, color: isActive ? C.gold : C.textDim }}>
            {isActive ? <ArrowIcon dir={sortDir} size={12} /> : <SortBothIcon size={12} />}
            {showLevel && <LevelBadge n={level + 1} />}
          </span>
        </button>
      ) : (
        <span style={{ ...labelStyle, display: 'block', padding: '0 12px', lineHeight: '50px', color: C.textMuted }}>{col.label}</span>
      )}
    </th>
  )
}

// ── Anime row (desktop table) ───────────────────────────────────────────────
export function AnimeRow({ anime, index, onNavigate, onEdit, onTag, narrow }) {
  const sc = STATUS_COLOR[anime.status] || C.textMuted
  const canNavigate = !!anime.anilistId

  const td = { padding: '12px', borderBottom: '1px solid rgba(255,255,255,0.05)', verticalAlign: 'middle' }

  // With an AniList link, the poster + title is a real link (new tab,
  // middle-click) and a click anywhere else on the row opens the title too.
  // Without one, the row opens the editor instead of being dead.
  const rowProps = canNavigate
    ? { onClick: e => { if (!e.target.closest('a, button')) onNavigate('Info', anime.anilistId) } }
    : editTarget(onEdit, anime.title)
  const TitleWrap = canNavigate ? Link : 'div'

  return (
    <tr
      className="alf-ml-row"
      {...rowProps}
      style={{ '--sc': sc, cursor: 'pointer' }}
    >
      {/* # with the status gem on the left edge */}
      <td style={{ ...td, textAlign: 'center', position: 'relative' }}>
        <span aria-hidden="true" className="alf-ml-gem" style={{ position: 'absolute', left: 0, top: '22%', bottom: '22%', width: 2, borderRadius: 2, background: sc, boxShadow: `0 0 10px ${sc}` }} />
        <span style={{ fontFamily: FONT.display, fontSize: 13, color: C.textDim }}>{index + 1}</span>
      </td>

      {/* Poster + title + status */}
      <td style={td}>
        <TitleWrap
          {...(canNavigate ? { to: infoTo(anime.anilistId), className: 'alf-ml-link', 'aria-label': anime.title } : {})}
          style={{ ...linkReset, display: 'flex', alignItems: 'center', gap: 16, minWidth: 0 }}
        >
          <div className="alf-ml-thumb" style={{
            width: 54, height: 78, flexShrink: 0, borderRadius: 9, overflow: 'hidden',
            background: C.surface, border: '1px solid rgba(255,255,255,0.08)',
            boxShadow: '0 6px 16px rgba(0,0,0,0.45)',
          }}>
            {anime.coverImage
              ? <img {...storedAnilistPosterProps(anime.coverImage, '54px')} alt="" loading="lazy" style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
              : placeholder(18)
            }
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 7, minWidth: 0 }}>
            <span className="alf-ml-title" style={{
              fontSize: 15, fontWeight: 600, lineHeight: 1.3, color: C.textMuted,
              overflow: 'hidden', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical',
            }}>
              {anime.title}
            </span>
            {!canNavigate && (
              <span style={{ fontSize: 13, color: C.textDim, fontFamily: FONT.story, fontStyle: 'italic' }}>
                Edit only — no AniList link
              </span>
            )}
            <span style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
              <StatusChip status={anime.status} />
              {anime.pendingSync && <SyncMarker entry={anime} />}
            </span>
          </div>
        </TitleWrap>
        {anime.customTags?.length > 0 && (
          <div className="yf" style={{ ...themeVars(C), paddingLeft: 62, marginTop: 8 }}>
            <TagLine tags={anime.customTags} max={4} onTagClick={onTag} />
          </div>
        )}
      </td>

      <td style={{ ...td, textAlign: 'center' }}>
        <ProgressCell episodes={anime.episodes} />
      </td>

      <td style={{ ...td, textAlign: 'center' }}>
        <span style={{ fontFamily: FONT.display, fontSize: 14, color: anime.year ? C.textMuted : C.textDim }}>{anime.year || '—'}</span>
      </td>

      <td style={td}>
        <AddedCell at={anime.createdAt} />
      </td>

      {!narrow && (
        <td style={td}>
          <span style={{ fontSize: 13, color: anime.dateCompleted ? C.textMuted : C.textDim, fontFamily: FONT.display, letterSpacing: '0.03em', whiteSpace: 'nowrap' }}>
            {formatDate(anime.dateCompleted)}
          </span>
        </td>
      )}

      {!narrow && (
        <td style={{ ...td, textAlign: 'center' }}>
          <FormatBadge format={anime.format} />
        </td>
      )}

      {!narrow && (
        <td style={{ ...td, textAlign: 'center' }}>
          <WatchCountDisplay count={anime.rewatchCount} />
        </td>
      )}

      <td style={{ ...td, textAlign: 'center' }}>
        <ScoreDisplay rating={anime.rating} />
      </td>

      <td style={{ ...td, textAlign: 'center' }}>
        <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center' }}>
          <EditButton title={anime.title} onEdit={onEdit} />
        </div>
      </td>
    </tr>
  )
}

// ── Mobile card ───────────────────────────────────────────────────────────────
export function MobileAnimeCard({ anime, onEdit, onTag }) {
  const sc = STATUS_COLOR[anime.status] || C.textMuted
  const fc = FORMAT_COLOR[anime.format] || C.primary
  const canNavigate = !!anime.anilistId
  const rewatches = anime.rewatchCount || 0
  const rc = anime.rating ? scoreColor(anime.rating) : C.textDim
  const progress = progressText(anime.episodes)

  // With an AniList link, a real link covers the card and the Edit button
  // sits above it (a sibling, never inside the link). Without one, the card
  // opens the editor instead of being dead.
  return (
    <div
      className="alf-ml-card"
      {...(canNavigate ? {} : editTarget(onEdit, anime.title))}
      style={{
        position: 'relative', overflow: 'hidden',
        display: 'flex', gap: 12, padding: '10px 12px 10px 10px',
        borderRadius: 14,
        background: `linear-gradient(90deg, ${sc}10, rgba(21,32,57,0.62) 38%, rgba(14,21,38,0.5))`,
        border: '1px solid rgba(255,255,255,0.06)',
        boxShadow: '0 8px 22px rgba(0,0,0,0.35)',
        cursor: 'pointer',
        WebkitTapHighlightColor: 'transparent', touchAction: 'manipulation',
      }}
    >
      <span aria-hidden="true" style={{ position: 'absolute', left: 0, top: '18%', bottom: '18%', width: 2, borderRadius: 2, background: sc, boxShadow: `0 0 10px ${sc}` }} />

      {canNavigate && (
        <Link
          to={infoTo(anime.anilistId)}
          className="alf-ml-cardlink"
          aria-label={anime.title}
          style={{ ...linkReset, position: 'absolute', inset: 0, zIndex: 1, borderRadius: 14 }}
        />
      )}

      <div style={{
        width: 72, height: 104, flexShrink: 0, position: 'relative',
        borderRadius: 10, overflow: 'hidden', background: C.surface,
        border: '1px solid rgba(255,255,255,0.08)',
      }}>
        {anime.coverImage
          ? <img {...storedAnilistPosterProps(anime.coverImage, '72px')} alt="" loading="lazy" style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
          : placeholder(22)
        }
        {anime.format && (
          <>
            <div aria-hidden="true" style={{ position: 'absolute', inset: 0, background: 'linear-gradient(180deg, rgba(7,11,22,0.5), transparent 35%)' }} />
            <PosterBadge color={fc} style={{ top: 5, left: 5 }}>{anime.format}</PosterBadge>
          </>
        )}
      </div>

      <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 6 }}>
        <span style={{
          fontSize: 14, fontWeight: 600, color: C.text, lineHeight: 1.3,
          display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden',
          overflowWrap: 'anywhere',
        }}>{anime.title}</span>

        <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap', fontFamily: FONT.display }}>
          {anime.rating ? (
            <span title={ratingLabel(anime.rating)} style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: 13, fontWeight: 700, color: rc }}>
              <StarIcon size={12} color={rc} />{anime.rating}
              <span style={{ position: 'absolute', width: 1, height: 1, overflow: 'hidden', clip: 'rect(0 0 0 0)' }}> out of 10, {ratingLabel(anime.rating)}</span>
            </span>
          ) : (
            <span style={{ fontSize: 12, color: C.textDim }}>—</span>
          )}
          {anime.year && <span style={{ fontSize: 11, color: C.textDim }}>{anime.year}</span>}
          {rewatches > 0 && (
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: 11, fontWeight: 700, color: C.primary }}>
              <RewatchIcon size={12} />{rewatches}
            </span>
          )}
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0, fontFamily: FONT.display }}>
          <span style={{ fontSize: 9.5, letterSpacing: '0.18em', color: C.primary, flexShrink: 0 }}>EP</span>
          <span style={{ fontSize: 12, fontWeight: 700, color: progress ? C.text : C.textDim, whiteSpace: 'nowrap' }}>{progress ? progress.text : '—'}</span>
          {progress?.pct != null && <span style={{ flex: 1, minWidth: 0, maxWidth: 110 }}><ProgressBar pct={progress.pct} /></span>}
        </div>

        {anime.dateCompleted && (
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: 10.5, color: C.textDim, fontFamily: FONT.display, letterSpacing: '0.03em' }}>
            <CalendarIcon size={11} />{formatDate(anime.dateCompleted)}
          </span>
        )}

        {!canNavigate && (
          <span style={{ fontSize: 13, color: C.textDim, fontFamily: FONT.story, fontStyle: 'italic', lineHeight: 1.2 }}>
            Edit only — no AniList link
          </span>
        )}

        <div style={{ marginTop: 'auto', display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <StatusChip status={anime.status} small />
          {anime.pendingSync
            ? <SyncMarker entry={anime} compact />
            : <RelativeDate at={anime.createdAt} style={{ fontSize: 10.5, color: C.textDim, fontFamily: FONT.display, letterSpacing: '0.03em' }} />}
        </div>

        {/* Above the card's link, so a tag filters instead of opening the title */}
        {anime.customTags?.length > 0 && (
          <div className="yf" style={{ ...themeVars(C), position: 'relative', zIndex: 2, minWidth: 0 }}>
            <TagLine tags={anime.customTags} max={3} onTagClick={onTag} />
          </div>
        )}
      </div>

      <div style={{ alignSelf: 'center', marginRight: -4, position: 'relative', zIndex: 2, display: 'flex', flexDirection: 'column', gap: 4 }}>
        <EditButton title={anime.title} onEdit={onEdit} size={44} iconSize={17} />
      </div>
    </div>
  )
}
