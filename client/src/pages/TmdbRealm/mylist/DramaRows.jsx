// One entry of My List: a table row on desktop, a card on phones.
import { memo } from 'react'
import { clickable } from '../a11y'
import { kindOf } from '../entryShared'
import { tmdbPosterProps, ratingLabel } from '../../../utils/display'
import RelTime from '../RelTime'
import InfoLink from '../InfoLink'
import PendingSyncMark from '../PendingSync'
import { TagLine } from '../../../components/Tags'
import { themeVars } from '../../../components/featureTheme'
import { StarIcon, RewatchIcon, CalendarIcon } from './icons'
import {
  EditButton, StatusChip, FormatBadge, CountryPill, PosterBadge,
  ScoreDisplay, RewatchDisplay, ProgressDisplay, AddedCell,
} from './cells'
import { formatDate } from './listConfig'
import { progressLabel } from '../entryShared'
import { srOnly } from '../../../components/dashboard/dashKit'
import { useRealm } from '../realmContext'
import { FONT } from '../fonts'

// A whole row that opens the editor. Enter/Space only count when the row
// itself has focus: on a button inside it (a tag) they do that button's job,
// not open the editor.
function editTarget(onEdit, title) {
  const props = clickable(onEdit, true, { role: 'button' })
  return {
    ...props,
    onKeyDown: e => { if (e.target === e.currentTarget) props.onKeyDown(e) },
    'aria-label': `Edit ${title}`,
  }
}

// ── Drama row (desktop table) ─────────────────────────────────────────────────
export const DramaRow = memo(function DramaRow({ drama, index, onOpen, onEdit, onTag, narrow }) {
  const { C, STATUS_COLOR, entryType, hasOrigin } = useRealm()
  const { placeholder } = useRealm().styles
  const kind = kindOf(drama)
  const sc = STATUS_COLOR[drama.status] || C.textMuted
  const canNavigate = !!drama.tmdbId

  const td = { padding: '12px', borderBottom: '1px solid rgba(255,255,255,0.05)', verticalAlign: 'middle' }

  // Linked rows: the poster + title is a real link (middle-click, new tab,
  // keyboard focus); a plain click anywhere else on the row opens it too.
  // Rows without a TMDB link open the editor instead of being dead.
  const rowProps = canNavigate
    ? {
        onClick: e => {
          if (e.defaultPrevented || e.target.closest('a, button')) return
          onOpen(drama)
        },
      }
    : editTarget(() => onEdit(drama), drama.title)

  return (
    <tr
      className={canNavigate ? 'mid-ml-row mid-ml-row-nav' : 'mid-ml-row'}
      {...rowProps}
      style={{ '--sc': sc, cursor: 'pointer' }}
    >
      {/* # with the status gem on the left edge */}
      <td style={{ ...td, textAlign: 'center', position: 'relative' }}>
        <span aria-hidden="true" className="mid-ml-gem" style={{ position: 'absolute', left: 0, top: '22%', bottom: '22%', width: 2, borderRadius: 2, background: sc, boxShadow: `0 0 10px ${sc}` }} />
        <span style={{ fontFamily: FONT.display, fontSize: 13, color: C.textDim }}>{index + 1}</span>
      </td>

      {/* Poster + title + status */}
      <td style={td}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 16, minWidth: 0 }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6, minWidth: 0, flex: 1 }}>
          <InfoLink
            id={canNavigate ? drama.tmdbId : null}
            kind={kind}
            aria-label={canNavigate ? drama.title : undefined}
            className="mid-ml-link"
            style={{ display: 'flex', alignItems: 'center', gap: 16, minWidth: 0, flex: 1, borderRadius: 8 }}
          >
          <div className="mid-ml-thumb" style={{
            width: 54, height: 78, flexShrink: 0, borderRadius: 9, overflow: 'hidden',
            background: C.surface, border: '1px solid rgba(255,255,255,0.08)',
            boxShadow: '0 6px 16px rgba(0,0,0,0.45)',
          }}>
            {drama.coverImage
              ? <img {...tmdbPosterProps(drama.coverImage, '54px')} alt="" loading="lazy" decoding="async" style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
              : placeholder(18)
            }
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 7, minWidth: 0, flex: 1 }}>
            <span className="mid-ml-title" style={{
              fontSize: 15, fontWeight: 600, lineHeight: 1.3, color: C.textMuted,
              overflow: 'hidden', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical',
            }}>
              {drama.title}
            </span>
            {!canNavigate && (
              <span style={{ fontSize: 13, color: C.textDim, fontFamily: FONT.story, fontStyle: 'italic' }}>
                Edit only — no TMDB link
              </span>
            )}
            <span style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
              <StatusChip status={drama.status} />
              {drama.pendingSync && <PendingSyncMark />}
            </span>
          </div>
          </InfoLink>
          {drama.customTags?.length > 0 && (
            <span className="mid-ml-tags" style={{ ...themeVars(C), paddingLeft: 62, minWidth: 0 }}>
              <TagLine tags={drama.customTags} max={3} onTagClick={onTag} />
            </span>
          )}
          </div>
        </div>
      </td>

      <td style={{ ...td, textAlign: 'center' }}>
        <ProgressDisplay drama={drama} />
      </td>

      {hasOrigin && (
        <td style={{ ...td, textAlign: 'center' }}>
          <CountryPill drama={drama} />
        </td>
      )}

      <td style={{ ...td, textAlign: 'center' }}>
        <span style={{ fontFamily: FONT.display, fontSize: 14, color: drama.year ? C.textMuted : C.textDim }}>{drama.year || '—'}</span>
      </td>

      <td style={td}>
        <AddedCell date={drama.createdAt} />
      </td>

      {!narrow && (
        <td style={td}>
          <span style={{ fontSize: 13, color: drama.dateCompleted ? C.textMuted : C.textDim, fontFamily: FONT.display, letterSpacing: '0.03em', whiteSpace: 'nowrap' }}>
            {formatDate(drama.dateCompleted)}
          </span>
        </td>
      )}

      {!narrow && (
        <td style={{ ...td, textAlign: 'center' }}>
          <FormatBadge format={drama.format} type={entryType(drama)} />
        </td>
      )}

      {!narrow && (
        <td style={{ ...td, textAlign: 'center' }}>
          <RewatchDisplay count={drama.rewatchCount} />
        </td>
      )}

      <td style={{ ...td, textAlign: 'center' }}>
        <ScoreDisplay rating={drama.rating} />
      </td>

      <td style={{ ...td, textAlign: 'center' }}>
        <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center' }}>
          <EditButton drama={drama} onEdit={onEdit} size={36} />
        </div>
      </td>
    </tr>
  )
})

// ── Mobile card ───────────────────────────────────────────────────────────────
export const MobileDramaCard = memo(function MobileDramaCard({ drama, onEdit, onTag }) {
  const { C, STATUS_COLOR, TYPE_COLOR, entryType, hasOrigin } = useRealm()
  const { countryOf, scoreColor } = useRealm().list
  const { placeholder } = useRealm().styles
  const sc = STATUS_COLOR[drama.status] || C.textMuted
  const tc = TYPE_COLOR[entryType(drama)] || C.textMuted
  const canNavigate = !!drama.tmdbId
  const rewatches = drama.rewatchCount || 0
  const rc = drama.rating ? scoreColor(drama.rating) : C.textDim
  // The badge on the cover: the origin, or the format without one
  const corner = hasOrigin ? countryOf(drama)?.toUpperCase() : drama.format

  // The card body is the link (or, with no TMDB link, opens the editor); the
  // Edit button sits beside it, never inside it.
  return (
    <div
      className="mid-ml-card"
      style={{
        position: 'relative', overflow: 'hidden',
        display: 'flex', gap: 4, padding: '10px 8px 10px 10px',
        borderRadius: 14,
        background: `linear-gradient(90deg, ${sc}10, rgba(${C.rgb.raised},0.62) 38%, rgba(${C.rgb.panel},0.5))`,
        border: '1px solid rgba(255,255,255,0.06)',
        boxShadow: '0 8px 22px rgba(0,0,0,0.35)',
        cursor: 'pointer',
        WebkitTapHighlightColor: 'transparent', touchAction: 'manipulation',
      }}
    >
      <span aria-hidden="true" style={{ position: 'absolute', left: 0, top: '18%', bottom: '18%', width: 2, borderRadius: 2, background: sc, boxShadow: `0 0 10px ${sc}` }} />

      <div style={{ display: 'flex', flexDirection: 'column', gap: 8, flex: 1, minWidth: 0 }}>
      <InfoLink
        id={canNavigate ? drama.tmdbId : null}
        kind={kindOf(drama)}
        onActivate={() => onEdit(drama)}
        className="mid-ml-card-link"
        aria-label={canNavigate ? drama.title : `Edit ${drama.title}`}
        style={{ display: 'flex', gap: 12, flex: 1, minWidth: 0, borderRadius: 10, cursor: 'pointer', WebkitTapHighlightColor: 'transparent' }}
      >
      <div style={{
        width: 72, height: 104, flexShrink: 0, position: 'relative',
        borderRadius: 10, overflow: 'hidden', background: C.surface,
        border: '1px solid rgba(255,255,255,0.08)',
      }}>
        {drama.coverImage
          ? <img {...tmdbPosterProps(drama.coverImage, '72px')} alt="" loading="lazy" decoding="async" style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
          : placeholder(22)
        }
        {corner && (
          <>
            <div aria-hidden="true" style={{ position: 'absolute', inset: 0, background: `linear-gradient(180deg, rgba(${C.rgb.shade},0.5), transparent 35%)` }} />
            <PosterBadge color={tc} style={{ top: 5, left: 5 }}>{corner}</PosterBadge>
          </>
        )}
      </div>

      <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 6 }}>
        <span style={{
          fontSize: 14, fontWeight: 600, color: C.text, lineHeight: 1.3,
          display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden',
          overflowWrap: 'anywhere',
        }}>{drama.title}</span>

        <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap', fontFamily: FONT.display }}>
          {drama.rating ? (
            <span title={ratingLabel(drama.rating)} style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: 13, fontWeight: 700, color: rc }}>
              <StarIcon size={12} color={rc} />{drama.rating}
              <span style={srOnly}> out of 10, {ratingLabel(drama.rating)}</span>
            </span>
          ) : (
            <span style={{ fontSize: 12, color: C.textDim }}>—</span>
          )}
          {hasOrigin && drama.format && <span style={{ fontSize: 11, color: tc, letterSpacing: '0.05em' }}>{drama.format}</span>}
          {drama.year && <span style={{ fontSize: 11, color: C.textDim }}>{drama.year}</span>}
          {rewatches > 0 && (
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: 11, fontWeight: 700, color: C.gold }}>
              <RewatchIcon size={12} />{rewatches}×
            </span>
          )}
        </div>

        {progressLabel(drama) && (
          <span style={{ fontSize: 11, color: C.textMuted, fontFamily: FONT.display, letterSpacing: '0.06em' }}>
            {progressLabel(drama)}
          </span>
        )}

        {drama.dateCompleted && (
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: 10.5, color: C.textDim, fontFamily: FONT.display, letterSpacing: '0.03em' }}>
            <CalendarIcon size={11} />{formatDate(drama.dateCompleted)}
          </span>
        )}

        {!canNavigate && (
          <span style={{ fontSize: 12, color: C.textDim, fontFamily: FONT.story, fontStyle: 'italic' }}>
            Edit only — no TMDB link
          </span>
        )}

        <div style={{ marginTop: 'auto', display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <StatusChip status={drama.status} small />
          {drama.pendingSync
            ? <PendingSyncMark compact />
            : <RelTime date={drama.createdAt} style={{ fontSize: 10.5, color: C.textDim, fontFamily: FONT.display, letterSpacing: '0.03em', whiteSpace: 'nowrap' }} />}
        </div>
      </div>
      </InfoLink>
      {drama.customTags?.length > 0 && (
        <span className="mid-ml-tags" style={{ ...themeVars(C), paddingLeft: 84, minWidth: 0 }}>
          <TagLine tags={drama.customTags} max={3} onTagClick={onTag} />
        </span>
      )}
      </div>

      <div style={{ alignSelf: 'flex-start', display: 'flex', flexDirection: 'column', gap: 4 }}>
        <EditButton drama={drama} onEdit={onEdit} size={44} />
      </div>
    </div>
  )
})
