// client/src/pages/Alfheim/info/InfoHero.jsx
// The hero: banner art, poster with the Add / Edit and Compare buttons,
// title, scores, episodes / progress, genres and studios
import { Link } from 'react-router-dom'
import {
  detectAnimeFormat, getTitle, getYear, getCover, formatScore, formatStatus,
} from '../../../utils/anilistAnimeSearch'
import { anilistPosterProps, ratingLabel } from '../../../utils/display'
import { compareWithHref } from '../../../utils/compare'
import { C, FONT } from '../theme'
import { Filigree } from '../ornaments'
import { RetryButton } from '../feedback'
import { STATUS_CONFIG, myRatingColor, episodeProgress } from '../entryShared'
import RelativeDate from '../RelativeDate'
import { formatColor, formatRuntime } from './infoUtil'
import { shimmerBg } from './styles'
import { Placeholder, HeroStat } from './ui'

// onAction: the Add / Edit button (signs in first when signed out)
export default function InfoHero({ data, anilistId, existing, existingReady, lookupFailed, onRetryLookup, onAction, isCompact }) {
  const format       = detectAnimeFormat(data)
  const fColor       = formatColor(format)
  const year         = getYear(data)
  const cover        = getCover(data)
  const title        = getTitle(data)
  const altTitle     = data.title?.romaji !== title ? data.title?.romaji : null
  const nativeTitle  = data.title?.native || null
  const aniScore     = formatScore(data.averageScore)
  const statusCfg    = existing ? (STATUS_CONFIG[existing.status] || {}) : null
  const myProgress   = existing ? episodeProgress(existing.episodes) : null
  const runtime      = formatRuntime(data.duration, format)

  const posterW = isCompact ? 200 : 250
  const posterH = isCompact ? 290 : 362

  const mainStudios = (data.studios?.edges || []).filter((e) => e.isMain).map((e) => e.node.name)
  const heroArt      = data.bannerImage || cover

  return (
    <div style={{ position: 'relative', marginBottom: isCompact ? 44 : 64, borderRadius: isCompact ? 18 : 24, overflow: 'hidden', border: `1px solid ${C.borderGold}`, boxShadow: '0 30px 80px rgba(0,0,0,0.5)' }}>
      {heroArt && (
        <div aria-hidden="true" style={{ position: 'absolute', inset: 0 }}>
          <img src={heroArt} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover', objectPosition: 'center 25%', opacity: data.bannerImage ? 0.42 : 0.22, transform: 'scale(1.04)' }} />
        </div>
      )}
      <div aria-hidden="true" style={{ position: 'absolute', inset: 0, background: `linear-gradient(${isCompact ? '180deg' : '90deg'}, rgba(7,11,22,0.55) 0%, rgba(7,11,22,0.82) ${isCompact ? '35%' : '30%'}, rgba(7,11,22,0.94) 100%)` }} />
      <div aria-hidden="true" style={{ position: 'absolute', inset: 0, background: `radial-gradient(70% 60% at 15% 0%, ${fColor}26, transparent 60%), radial-gradient(60% 60% at 100% 100%, ${C.aurora}1c, transparent 60%)` }} />
      <Filigree color={C.gold} size={18} opacity={0.65} inset={12} />

      <div style={{
        position: 'relative', zIndex: 1,
        display: 'flex',
        gap: isCompact ? 22 : 52,
        alignItems: isCompact ? 'center' : 'flex-start',
        flexDirection: isCompact ? 'column' : 'row',
        padding: isCompact ? '28px 18px 26px' : '48px 52px 48px',
      }}>

        {/* Poster + action button */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14, alignItems: 'center', flexShrink: 0 }}>
          <div style={{ position: 'relative', width: posterW, height: posterH }}>
            {/* glow halo behind the poster */}
            <div aria-hidden="true" style={{ position: 'absolute', inset: -24, borderRadius: 30, background: `radial-gradient(closest-side, ${fColor}40, transparent)` }} />
            <div style={{ position: 'relative', width: posterW, height: posterH, background: C.surface, borderRadius: 16, border: `1px solid ${fColor}77`, overflow: 'hidden', boxShadow: `0 26px 70px rgba(0,0,0,0.8), 0 0 0 4px rgba(7,11,22,0.6), 0 0 0 5px ${fColor}33` }}>
              {cover ? <img {...anilistPosterProps(data.coverImage, `${posterW}px`)} alt={title} style={{ width: '100%', height: '100%', objectFit: 'cover' }} /> : <Placeholder size={44} />}
              <Filigree color={C.gold} size={14} opacity={0.8} />
            </div>
          </div>

          {!existingReady ? (
            // Still checking the list: a quiet placeholder, so "Add to My
            // List" never flashes before the user's entry arrives
            <div role="status" aria-label="Checking your list" style={{ width: posterW, height: 46, borderRadius: 999, border: '1px solid rgba(255,255,255,0.07)', boxSizing: 'border-box', ...shimmerBg }} />
          ) : (
          <button
            type="button"
            onClick={onAction}
            style={{
              width: posterW, minHeight: 46, borderRadius: 999,
              fontFamily: FONT.display, fontSize: 11, fontWeight: 700, letterSpacing: '0.18em', textTransform: 'uppercase',
              color: existing ? (statusCfg?.color || C.gold) : C.bg,
              background: existing ? `${statusCfg?.color || C.gold}18` : `linear-gradient(135deg, ${C.gold}, #E3B45F)`,
              border: `1px solid ${existing ? (statusCfg?.color || C.gold) + '77' : C.gold}`,
              boxShadow: existing ? 'none' : `0 0 28px ${C.gold}44`,
              cursor: 'pointer', transition: 'transform .2s, box-shadow .2s',
              display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 9,
            }}
            onMouseEnter={(e) => { e.currentTarget.style.transform = 'translateY(-2px)' }}
            onMouseLeave={(e) => { e.currentTarget.style.transform = 'none' }}
          >
            {existing
              ? <><span aria-hidden="true" style={{ fontSize: 14 }}>{statusCfg?.rune}</span> {existing.status} · Edit</>
              : <>+ Add to My List</>}
          </button>
          )}
          <Link
            to={compareWithHref('anime', anilistId)}
            className="alf-x-btn"
            style={{ width: posterW, minHeight: 44, boxSizing: 'border-box' }}
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="3" y="5" width="7" height="14" rx="1.5" /><rect x="14" y="5" width="7" height="14" rx="1.5" /></svg>
            Compare
          </Link>
        </div>

        {/* Info column */}
        <div style={{ flex: 1, minWidth: 0, width: isCompact ? '100%' : 'auto', display: 'flex', flexDirection: 'column', gap: 20, alignItems: isCompact ? 'center' : 'stretch', textAlign: isCompact ? 'center' : 'left' }}>

          {/* Badges */}
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', justifyContent: isCompact ? 'center' : 'flex-start' }}>
            <span style={{ fontSize: 10, letterSpacing: '0.18em', color: fColor, padding: '5px 13px', borderRadius: 999, border: `1px solid ${fColor}66`, background: fColor + '14', fontFamily: FONT.display, fontWeight: 700 }}>{format}</span>
            {data.status && (
              <span style={{ fontSize: 10, letterSpacing: '0.15em', color: data.status === 'FINISHED' ? C.textMuted : C.primary, padding: '5px 13px', borderRadius: 999, border: `1px solid ${data.status === 'FINISHED' ? 'rgba(255,255,255,0.14)' : C.primary + '55'}`, background: data.status === 'FINISHED' ? 'transparent' : C.primarySoft, fontFamily: FONT.display, fontWeight: 600, display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                {data.status === 'RELEASING' && <span aria-hidden="true" style={{ width: 6, height: 6, borderRadius: '50%', background: C.primary, boxShadow: `0 0 8px ${C.primary}` }} />}
                {formatStatus(data.status)}
              </span>
            )}
            {data.countryOfOrigin && data.countryOfOrigin !== 'JP' && (
              <span style={{ fontSize: 10, letterSpacing: '0.15em', color: C.aurora, padding: '5px 13px', borderRadius: 999, border: `1px solid ${C.aurora}55`, background: C.auroraSoft, fontFamily: FONT.display, fontWeight: 600 }}>{data.countryOfOrigin}</span>
            )}
          </div>

          {/* Title */}
          <div>
            <h2 style={{ fontFamily: FONT.display, fontSize: 'clamp(26px, 3.6vw, 48px)', fontWeight: 700, letterSpacing: '0.04em', color: C.text, margin: 0, lineHeight: 1.12, textShadow: `0 2px 30px rgba(0,0,0,0.6), 0 0 50px ${fColor}22`, overflowWrap: 'anywhere' }}>
              {title}
              {year && <span style={{ fontSize: 'clamp(15px, 1.8vw, 22px)', color: C.gold, fontWeight: 400, marginLeft: 14, letterSpacing: '0.1em', whiteSpace: 'nowrap' }}>({year})</span>}
            </h2>
            {altTitle && (
              <div style={{ fontSize: 19, color: C.textMuted, marginTop: 8, fontStyle: 'italic', fontFamily: FONT.story }}>{altTitle}</div>
            )}
            {nativeTitle && (
              <div style={{ fontSize: 13, color: C.textDim, marginTop: 4, letterSpacing: '0.06em' }}>{nativeTitle}</div>
            )}
          </div>

          {/* Scores */}
          <div style={{ display: 'flex', gap: isCompact ? 24 : 40, flexWrap: 'wrap', alignItems: 'flex-start', justifyContent: isCompact ? 'center' : 'flex-start' }}>
            {aniScore && parseFloat(aniScore) > 0 && (
              <HeroStat label="AniList" rune="ᛏ" sub={data.favourites > 0 ? `${data.favourites.toLocaleString()} favourites` : null}>
                <div style={{ display: 'flex', alignItems: 'baseline', gap: 4, justifyContent: isCompact ? 'center' : 'flex-start' }}>
                  <span style={{ fontFamily: FONT.display, fontSize: isCompact ? 34 : 42, fontWeight: 700, color: C.gold, textShadow: `0 0 26px ${C.gold}77`, lineHeight: 1 }}>★ {aniScore}</span>
                  <span style={{ fontSize: 12, color: C.textDim }}>/10</span>
                </div>
              </HeroStat>
            )}
            <HeroStat label="Mine" rune="★" sub={
              lookupFailed ? (
                <span role="alert" style={{ display: 'flex', flexDirection: 'column', alignItems: isCompact ? 'center' : 'flex-start', gap: 8 }}>
                  <span style={{ color: C.red }}>Couldn’t check your list</span>
                  <RetryButton small onClick={onRetryLookup} />
                </span>
              ) : existingReady && !existing ? 'Not in list'
                : existing ? (
                  // When it joined the list (and when it last changed)
                  <span style={{ display: 'flex', flexDirection: 'column', gap: 2, alignItems: isCompact ? 'center' : 'flex-start' }}>
                    {existing.rating ? <span style={{ color: myRatingColor(existing.rating), letterSpacing: '0.14em', textTransform: 'uppercase', fontFamily: FONT.display, fontSize: 10 }}>{ratingLabel(existing.rating)}</span> : null}
                    <RelativeDate at={existing.createdAt} />
                    {existing.updatedAt && existing.createdAt && new Date(existing.updatedAt) - new Date(existing.createdAt) > 60_000 && (
                      <RelativeDate at={existing.updatedAt} prefix="Updated" />
                    )}
                  </span>
                ) : null
            }>
              <div title={existing?.rating ? ratingLabel(existing.rating) : undefined} style={{ display: 'flex', alignItems: 'baseline', gap: 4, justifyContent: isCompact ? 'center' : 'flex-start' }}>
                <span style={{ fontFamily: FONT.display, fontSize: isCompact ? 34 : 42, fontWeight: 700, color: myRatingColor(existing?.rating), lineHeight: 1, transition: 'color .3s' }}>
                  {existing?.rating || '—'}
                </span>
                <span style={{ fontSize: 12, color: C.textDim }}>/10</span>
              </div>
            </HeroStat>
            {data.popularity > 0 && (
              <HeroStat label="Members" rune="ᚱ">
                <div style={{ fontFamily: FONT.display, fontSize: isCompact ? 26 : 30, fontWeight: 700, color: C.crystal, lineHeight: 1.15 }}>{data.popularity.toLocaleString()}</div>
              </HeroStat>
            )}
          </div>

          {/* Episodes / runtime / progress */}
          {(data.episodes > 0 || runtime || myProgress) && (
            <div style={{ display: 'flex', gap: isCompact ? 22 : 34, flexWrap: 'wrap', justifyContent: isCompact ? 'center' : 'flex-start', paddingTop: 16, borderTop: '1px solid rgba(255,255,255,0.07)', width: isCompact ? '100%' : 'auto' }}>
              {[
                data.episodes > 0   && { label: 'Episodes',    value: data.episodes,    rune: 'ᚹ' },
                runtime             && { label: 'Runtime',     value: runtime,           rune: 'ᛏ' },
                // Unknown total but episodes watched: "5 / ?" with no bar
                myProgress && { label: 'My Progress', value: myProgress.total ? `${myProgress.current}/${myProgress.total}` : `${myProgress.current} / ?`, rune: 'ᛗ', color: fColor, pct: myProgress.pct },
              ].filter(Boolean).map((item) => (
                <HeroStat key={item.label} label={item.label} rune={item.rune}>
                  <div style={{ fontSize: 22, fontWeight: 700, color: item.color || C.text, fontFamily: FONT.display }}>{item.value}</div>
                  {item.pct != null && (
                    <div style={{ height: 3, width: 90, margin: isCompact ? '6px auto 0' : '6px 0 0', background: 'rgba(255,255,255,0.08)', borderRadius: 3, overflow: 'hidden' }}>
                      <div style={{ height: '100%', width: `${item.pct}%`, background: `linear-gradient(90deg, ${C.aurora}, ${C.primary})` }} />
                    </div>
                  )}
                </HeroStat>
              ))}
            </div>
          )}

          {/* Genres */}
          {data.genres?.length > 0 && (
            <div style={{ display: 'flex', gap: 7, flexWrap: 'wrap', justifyContent: isCompact ? 'center' : 'flex-start' }}>
              {data.genres.map((g, i) => (
                <span key={i} style={{ fontSize: 10.5, letterSpacing: '0.1em', color: C.text, padding: '5px 13px', borderRadius: 999, border: '1px solid rgba(255,255,255,0.1)', background: 'rgba(255,255,255,0.04)', fontFamily: FONT.display }}>
                  {g}
                </span>
              ))}
            </div>
          )}

          {/* Studios */}
          {mainStudios.length > 0 && (
            <div style={{ fontSize: 13, color: C.textDim, letterSpacing: '0.04em', display: 'flex', alignItems: 'center', gap: 8, justifyContent: isCompact ? 'center' : 'flex-start' }}>
              <span aria-hidden="true" style={{ color: C.gold, fontFamily: FONT.display, fontSize: 14 }}>ᚾ</span>
              <span style={{ color: C.textMuted }}>{mainStudios.join(' · ')}</span>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
