// client/src/pages/Valhalla/info/InfoHero.jsx
// The Info page's hero: banner art, the poster with Add/Edit and Compare,
// then badges, titles, scores, progress, genres and creators.
import { Link } from 'react-router-dom'
import {
  detectMangaType,
  getTitle,
  getYear,
  getCover,
  formatScore,
  formatStatus,
} from '../../../utils/anilistSearch'
import { anilistPosterProps } from '../../../utils/display'
import { compareWithHref } from '../../../utils/compare'
import { C, FONT } from '../theme'
import { RetryButton } from '../StatusNotes'
import { Filigree } from '../ornaments'
import { STATUS_CONFIG, myRatingColor } from '../entryStatus'
import { RelTime } from '../ui'
import { myScoreHint } from '../uiShared'
import { typeColor } from './infoUtils'
import { placeholder, shimmerBg } from './styleBits'
import { HeroStat } from './infoUi'

export default function InfoHero({ data, existing, entryChecked, lookupFailed, onRetryLookup, numericId, staffEdges, onAddEdit, isCompact }) {
  const type         = detectMangaType(data)
  const tColor       = typeColor(type)
  const year         = getYear(data)
  const cover        = getCover(data)
  const title        = getTitle(data)
  const altTitle     = data.title?.romaji !== title ? data.title?.romaji : null
  const nativeTitle  = data.title?.native || null
  const aniScore     = formatScore(data.averageScore)
  const statusCfg    = existing ? (STATUS_CONFIG[existing.status] || {}) : null
  const posterW = isCompact ? 200 : 250
  const posterH = isCompact ? 290 : 362
  const heroArt   = data.bannerImage || cover
  // Ongoing titles often have no known total: progress still shows as
  // "12 / ?", just without the bar.
  const myChCur   = existing?.chapters?.current ?? 0
  const myChTotal = existing?.chapters?.total > 0 ? existing.chapters.total : null
  const showMyProgress = !!myChTotal || myChCur > 0

  // Layered: banner art, hearth-fire wash, then poster + details
  return (
    <div style={{ position: 'relative', marginBottom: isCompact ? 44 : 64, borderRadius: isCompact ? 18 : 24, overflow: 'hidden', border: `1px solid ${C.borderGold}`, boxShadow: '0 30px 80px rgba(0,0,0,0.5)' }}>
      {heroArt && (
        <div aria-hidden="true" style={{ position: 'absolute', inset: 0 }}>
          <img src={heroArt} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover', objectPosition: 'center 25%', opacity: data.bannerImage ? 0.42 : 0.22, transform: 'scale(1.04)' }} />
        </div>
      )}
      <div aria-hidden="true" style={{ position: 'absolute', inset: 0, background: `linear-gradient(${isCompact ? '180deg' : '90deg'}, rgba(12,8,6,0.55) 0%, rgba(12,8,6,0.82) ${isCompact ? '35%' : '30%'}, rgba(12,8,6,0.94) 100%)` }} />
      <div aria-hidden="true" style={{ position: 'absolute', inset: 0, background: `radial-gradient(70% 60% at 15% 0%, ${tColor}26, transparent 60%), radial-gradient(60% 60% at 100% 100%, ${C.aurora}1c, transparent 60%)` }} />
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
            <div aria-hidden="true" style={{ position: 'absolute', inset: -24, borderRadius: 30, background: `radial-gradient(closest-side, ${tColor}40, transparent)` }} />
            <div style={{ position: 'relative', width: posterW, height: posterH, background: C.surface, borderRadius: 16, border: `1px solid ${tColor}77`, overflow: 'hidden', boxShadow: `0 26px 70px rgba(0,0,0,0.8), 0 0 0 4px rgba(12,8,6,0.6), 0 0 0 5px ${tColor}33` }}>
              {cover ? <img {...(data.coverImage?.extraLarge && data.coverImage?.large ? anilistPosterProps(data.coverImage, `${posterW}px`) : { src: cover })} alt={title} style={{ width: '100%', height: '100%', objectFit: 'cover' }} /> : placeholder(44)}
              <Filigree color={C.gold} size={14} opacity={0.8} />
            </div>
          </div>

          {!entryChecked ? (
            // Still finding out whether this title is in the reader's list
            <div role="status" aria-label="Checking your list" style={{ width: posterW, minHeight: 46, borderRadius: 999, boxSizing: 'border-box', border: `1px solid ${C.borderGold}`, ...shimmerBg }} />
          ) : (
          <button
            type="button"
            onClick={onAddEdit}
            style={{
              width: posterW, minHeight: 46, borderRadius: 999,
              fontFamily: FONT.display, fontSize: 11, fontWeight: 700, letterSpacing: '0.18em', textTransform: 'uppercase',
              color: existing ? (statusCfg?.color || C.gold) : C.bg,
              background: existing ? `${statusCfg?.color || C.gold}18` : `linear-gradient(135deg, ${C.gold}, #D9A84E)`,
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
            to={compareWithHref('manga', data.id ?? numericId)}
            className="val-info-compare"
            style={{
              width: posterW, minHeight: 44, borderRadius: 999, boxSizing: 'border-box', textDecoration: 'none',
              fontFamily: FONT.display, fontSize: 10.5, fontWeight: 700, letterSpacing: '0.18em', textTransform: 'uppercase',
              color: C.aurora, background: 'rgba(16,11,8,0.6)', border: `1px solid ${C.borderAurora}`,
              display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 9,
            }}
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" aria-hidden="true"><rect x="3" y="5" width="7" height="14" rx="1.5" /><rect x="14" y="5" width="7" height="14" rx="1.5" /></svg>
            Compare
          </Link>
        </div>

        {/* Info column */}
        <div style={{ flex: 1, minWidth: 0, width: isCompact ? '100%' : 'auto', display: 'flex', flexDirection: 'column', gap: 20, alignItems: isCompact ? 'center' : 'stretch', textAlign: isCompact ? 'center' : 'left' }}>

          {/* Badges */}
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', justifyContent: isCompact ? 'center' : 'flex-start' }}>
            <span style={{ fontSize: 10, letterSpacing: '0.18em', color: tColor, padding: '5px 13px', borderRadius: 999, border: `1px solid ${tColor}66`, background: tColor + '14', fontFamily: FONT.display, fontWeight: 700 }}>{type}</span>
            {data.status && (
              <span style={{ fontSize: 10, letterSpacing: '0.15em', color: data.status === 'FINISHED' ? C.textMuted : C.primary, padding: '5px 13px', borderRadius: 999, border: `1px solid ${data.status === 'FINISHED' ? 'rgba(255,255,255,0.14)' : C.primary + '55'}`, background: data.status === 'FINISHED' ? 'transparent' : C.primarySoft, fontFamily: FONT.display, fontWeight: 600, display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                {data.status === 'RELEASING' && <span aria-hidden="true" style={{ width: 6, height: 6, borderRadius: '50%', background: C.primary, boxShadow: `0 0 8px ${C.primary}` }} />}
                {formatStatus(data.status)}
              </span>
            )}
            {data.countryOfOrigin && (
              <span style={{ fontSize: 10, letterSpacing: '0.15em', color: C.aurora, padding: '5px 13px', borderRadius: 999, border: `1px solid ${C.aurora}55`, background: C.auroraSoft, fontFamily: FONT.display, fontWeight: 600 }}>{data.countryOfOrigin}</span>
            )}
          </div>

          {/* Title */}
          <div>
            <h2 style={{ fontFamily: FONT.display, fontSize: 'clamp(26px, 3.6vw, 48px)', fontWeight: 700, letterSpacing: '0.04em', color: C.text, margin: 0, lineHeight: 1.12, textShadow: `0 2px 30px rgba(0,0,0,0.6), 0 0 50px ${tColor}22`, overflowWrap: 'anywhere' }}>
              {title}
              {year && <span style={{ fontSize: 'clamp(15px, 1.8vw, 22px)', color: C.gold, fontWeight: 400, marginLeft: 14, letterSpacing: '0.1em', whiteSpace: 'nowrap' }}>({year})</span>}
            </h2>
            {altTitle && (
              <div style={{ fontSize: 19, color: C.textMuted, marginTop: 8, fontStyle: 'italic', fontFamily: FONT.story, overflowWrap: 'anywhere' }}>{altTitle}</div>
            )}
            {nativeTitle && (
              <div style={{ fontSize: 13, color: C.textDim, marginTop: 4, letterSpacing: '0.06em', overflowWrap: 'anywhere' }}>{nativeTitle}</div>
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
            <HeroStat
              label="Mine" rune="★"
              sub={lookupFailed ? (
                <span role="alert" style={{ display: 'flex', flexDirection: 'column', alignItems: isCompact ? 'center' : 'flex-start', gap: 8 }}>
                  <span style={{ color: C.red }}>Couldn’t check your list</span>
                  <RetryButton small onClick={onRetryLookup} />
                </span>
              ) : entryChecked && !existing ? 'Not in list'
                : existing?.updatedAt && existing.updatedAt !== existing.createdAt ? <RelTime date={existing.updatedAt} prefix="Updated " />
                : existing?.createdAt ? <RelTime date={existing.createdAt} prefix="Added " />
                : null}
            >
              <div title={myScoreHint(existing?.rating)} style={{ display: 'flex', alignItems: 'baseline', gap: 4, justifyContent: isCompact ? 'center' : 'flex-start' }}>
                {existing?.rating ? <span className="val-sr">My rating: {myScoreHint(existing.rating)}</span> : null}
                <span aria-hidden={existing?.rating ? true : undefined} style={{ fontFamily: FONT.display, fontSize: isCompact ? 34 : 42, fontWeight: 700, color: myRatingColor(existing?.rating), lineHeight: 1, transition: 'color .3s' }}>
                  {existing?.rating || '—'}
                </span>
                <span style={{ fontSize: 12, color: C.textDim }}>/10</span>
              </div>
            </HeroStat>
            {data.popularity > 0 && (
              <HeroStat label="Readers" rune="ᚱ">
                <div style={{ fontFamily: FONT.display, fontSize: isCompact ? 26 : 30, fontWeight: 700, color: C.crystal, lineHeight: 1.15 }}>{data.popularity.toLocaleString()}</div>
              </HeroStat>
            )}
          </div>

          {/* Chapters / volumes / progress */}
          {(data.chapters > 0 || data.volumes > 0 || showMyProgress) && (
            <div style={{ display: 'flex', gap: isCompact ? 22 : 34, flexWrap: 'wrap', justifyContent: isCompact ? 'center' : 'flex-start', paddingTop: 16, borderTop: '1px solid rgba(255,255,255,0.07)', width: isCompact ? '100%' : 'auto' }}>
              {[
                data.chapters > 0 && { label: 'Chapters', value: data.chapters, rune: 'ᚹ' },
                data.volumes  > 0 && { label: 'Volumes',  value: data.volumes,  rune: 'ᚢ' },
                showMyProgress && { label: 'My Progress', value: myChTotal ? `${myChCur}/${myChTotal}` : `${myChCur} / ?`, rune: 'ᛗ', color: tColor, pct: myChTotal ? Math.min(100, (myChCur / myChTotal) * 100) : null },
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

          {/* Creators inline */}
          {staffEdges.length > 0 && (
            <div style={{ fontSize: 13, color: C.textDim, letterSpacing: '0.04em', display: 'flex', alignItems: 'baseline', gap: 8, justifyContent: isCompact ? 'center' : 'flex-start', minWidth: 0, maxWidth: '100%' }}>
              <span aria-hidden="true" style={{ color: C.gold, fontFamily: FONT.display, fontSize: 14, flexShrink: 0 }}>ᚾ</span>
              <span style={{ color: C.textMuted, overflowWrap: 'anywhere', minWidth: 0 }}>{staffEdges.map(e => `${e.node.name.full} (${e.role})`).join(' · ')}</span>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
