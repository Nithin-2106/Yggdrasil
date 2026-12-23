// client/src/pages/Midgard/info/InfoHero.jsx
// The hero: TMDB backdrop, poster with the list / trailers / compare buttons,
// then title, scores, counts, genres, networks and makers.
import { Link } from 'react-router-dom'
import { C, FONT, TYPE_COLOR } from '../theme'
import { Filigree } from '../ornaments'
import { STATUS_CONFIG, detectType, myRatingColor, episodeProgress, typeLabel, progressLabel, MID_NAV } from '../entryShared'
import { tmdbPosterProps, ratingLabel } from '../../../utils/display'
import { compareWithHref } from '../../../utils/compare'
import { IMG_BASE, filmRuntime } from './infoData'
import { placeholder, shimmerBg } from './styles'
import { HeroStat } from './ui'
import { MakersLine } from './People'

function typeColor(type) { return TYPE_COLOR[type] || C.primary }

export default function InfoHero({
  data, credits, isFilm, isCompact, runtime, videoCount, trailerCount,
  myEntry, entryKnown, lookupFailed, retryLookup, user, signIn, openModal, showTrailers, toggleTrailers,
}) {
  const type         = detectType(data)
  const tColor       = typeColor(type)
  // Faded behind the hero: w780 is plenty on phones, w1280 on wide screens
  const backdrop     = data.backdrop_path ? `${IMG_BASE}/${isCompact ? 'w780' : 'w1280'}${data.backdrop_path}` : null
  const poster       = data.poster_path   ? `${IMG_BASE}/w500${data.poster_path}`    : null
  const year         = data.first_air_date ? data.first_air_date.split('-')[0] : null
  const title        = data.name || data.original_name
  const altTitle     = data.original_name && data.original_name !== data.name ? data.original_name : null
  const tmdbRating   = data.vote_average ? data.vote_average.toFixed(1) : null
  const filmLength   = isFilm ? filmRuntime(data.runtime) : null
  const makers       = isFilm
    ? (credits?.crew || []).filter(c => c.job === 'Director').filter((c, i, a) => a.findIndex(x => x.id === c.id) === i).slice(0, 3)
    : (data.created_by || []).slice(0, 3)
  const statusCfg    = myEntry ? (STATUS_CONFIG[myEntry.status] || {}) : null
  const isLive       = data.status === 'Returning Series' || data.status === 'In Production'

  const posterW = isCompact ? 200 : 250
  const posterH = isCompact ? 290 : 362

  const heroArt  = backdrop || poster

  // Progress shows even with an unknown total ("3 / ?"), just without a bar
  const myProg = isFilm ? { show: false } : episodeProgress(myEntry?.episodes)
  const mySeason = !isFilm && Number(myEntry?.season?.current) > 0 && Number(myEntry?.season?.total) > 1 ? myEntry.season.current : null

  const heroBtn = {
    width: posterW, maxWidth: '100%', minHeight: 46, borderRadius: 999,
    fontFamily: FONT.display, fontSize: 11, fontWeight: 700, letterSpacing: '0.18em', textTransform: 'uppercase',
    cursor: 'pointer', transition: 'transform .2s, box-shadow .2s',
    display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 9,
  }
  const lift = { onMouseEnter: (e) => { e.currentTarget.style.transform = 'translateY(-2px)' }, onMouseLeave: (e) => { e.currentTarget.style.transform = 'none' } }

  // Layered: TMDB backdrop, night-sea wash, then poster + details
  return (
    <div style={{ position: 'relative', marginBottom: isCompact ? 44 : 64, borderRadius: isCompact ? 18 : 24, overflow: 'hidden', border: `1px solid ${C.borderGold}`, boxShadow: '0 30px 80px rgba(0,0,0,0.5)' }}>
      {heroArt && (
        <div aria-hidden="true" style={{ position: 'absolute', inset: 0 }}>
          <img src={heroArt} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover', objectPosition: 'center 25%', opacity: backdrop ? 0.42 : 0.22, transform: 'scale(1.04)' }} />
        </div>
      )}
      <div aria-hidden="true" style={{ position: 'absolute', inset: 0, background: `linear-gradient(${isCompact ? '180deg' : '90deg'}, rgba(6,12,16,0.55) 0%, rgba(6,12,16,0.82) ${isCompact ? '35%' : '30%'}, rgba(6,12,16,0.94) 100%)` }} />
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

        {/* Poster + action buttons */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12, alignItems: 'center', flexShrink: 0, maxWidth: '100%' }}>
          <div style={{ position: 'relative', width: posterW, height: posterH, maxWidth: '100%' }}>
            {/* glow halo behind the poster */}
            <div aria-hidden="true" style={{ position: 'absolute', inset: -24, borderRadius: 30, background: `radial-gradient(closest-side, ${tColor}40, transparent)` }} />
            <div style={{ position: 'relative', width: '100%', height: '100%', background: C.surface, borderRadius: 16, border: `1px solid ${tColor}77`, overflow: 'hidden', boxShadow: `0 26px 70px rgba(0,0,0,0.8), 0 0 0 4px rgba(6,12,16,0.6), 0 0 0 5px ${tColor}33` }}>
              {poster ? <img {...tmdbPosterProps(data.poster_path, `${posterW}px`)} alt={title} style={{ width: '100%', height: '100%', objectFit: 'cover' }} /> : placeholder(44)}
              <Filigree color={C.gold} size={14} opacity={0.8} />
            </div>
          </div>

          {!entryKnown ? (
            // Still checking the user's list: a neutral, inert placeholder
            <div role="status" aria-label="Checking your list" style={{
              ...heroBtn, marginTop: 2, cursor: 'default',
              border: '1px solid rgba(255,255,255,0.1)', ...shimmerBg,
            }} />
          ) : (
          <button
            type="button"
            onClick={() => { if (!user) { signIn(); return } openModal() }}
            style={{
              ...heroBtn,
              marginTop: 2,
              color: myEntry ? (statusCfg?.color || C.gold) : C.bg,
              background: myEntry ? `${statusCfg?.color || C.gold}18` : `linear-gradient(135deg, ${C.gold}, #D9A856)`,
              border: `1px solid ${myEntry ? (statusCfg?.color || C.gold) + '77' : C.gold}`,
              boxShadow: myEntry ? 'none' : `0 0 28px ${C.gold}44`,
            }}
            {...lift}
          >
            {myEntry
              ? <><span aria-hidden="true" style={{ fontSize: 14 }}>{statusCfg?.rune}</span> {myEntry.status} · Edit</>
              : <>+ Add to My List</>}
          </button>
          )}

          {trailerCount > 0 && (
          <button
            type="button"
            onClick={toggleTrailers}
            aria-expanded={showTrailers}
            style={{
              ...heroBtn,
              color: showTrailers ? C.bg : C.primary,
              background: showTrailers ? C.primary : C.primarySoft,
              border: `1px solid ${C.primary}66`,
            }}
            {...lift}
          >
            <svg width="12" height="12" viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.5v13l11-6.5z" fill="currentColor" /></svg>
            Trailers <span style={{ fontSize: 10, opacity: 0.75 }}>({videoCount})</span>
          </button>
          )}

          {/* Compare with other titles (adds this one to the comparison) */}
          <Link
            to={compareWithHref('drama', data.id, isFilm ? 'movie' : 'tv')}
            state={MID_NAV}
            style={{ ...heroBtn, color: C.crystal, background: 'rgba(143,227,208,0.08)', border: `1px solid ${C.crystal}55`, textDecoration: 'none', boxSizing: 'border-box' }}
            {...lift}
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <rect x="3" y="5" width="7" height="14" rx="1.5" /><rect x="14" y="5" width="7" height="14" rx="1.5" />
            </svg>
            Compare
          </Link>
        </div>

        {/* Info column */}
        <div style={{ flex: 1, minWidth: 0, width: isCompact ? '100%' : 'auto', display: 'flex', flexDirection: 'column', gap: 20, alignItems: isCompact ? 'center' : 'stretch', textAlign: isCompact ? 'center' : 'left' }}>

          {/* Badges */}
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', justifyContent: isCompact ? 'center' : 'flex-start' }}>
            <span style={{ fontSize: 10, letterSpacing: '0.18em', color: tColor, padding: '5px 13px', borderRadius: 999, border: `1px solid ${tColor}66`, background: tColor + '14', fontFamily: FONT.display, fontWeight: 700 }}>{typeLabel(type)}</span>
            {data.status && (
              <span style={{ fontSize: 10, letterSpacing: '0.15em', color: data.status === 'Ended' ? C.textMuted : C.primary, padding: '5px 13px', borderRadius: 999, border: `1px solid ${data.status === 'Ended' ? 'rgba(255,255,255,0.14)' : C.primary + '55'}`, background: data.status === 'Ended' ? 'transparent' : C.primarySoft, fontFamily: FONT.display, fontWeight: 600, display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                {isLive && <span aria-hidden="true" style={{ width: 6, height: 6, borderRadius: '50%', background: C.primary, boxShadow: `0 0 8px ${C.primary}` }} />}
                {data.status}
              </span>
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
          </div>

          {/* Scores */}
          <div style={{ display: 'flex', gap: isCompact ? 24 : 40, flexWrap: 'wrap', alignItems: 'flex-start', justifyContent: isCompact ? 'center' : 'flex-start' }}>
            {tmdbRating && parseFloat(tmdbRating) > 0 && (
              <HeroStat label="TMDB" rune="ᛏ" sub={data.vote_count > 0 ? `${data.vote_count.toLocaleString()} votes` : null}>
                <div style={{ display: 'flex', alignItems: 'baseline', gap: 4, justifyContent: isCompact ? 'center' : 'flex-start' }}>
                  <span style={{ fontFamily: FONT.display, fontSize: isCompact ? 34 : 42, fontWeight: 700, color: C.gold, textShadow: `0 0 26px ${C.gold}77`, lineHeight: 1 }}>★ {tmdbRating}</span>
                  <span style={{ fontSize: 12, color: C.textDim }}>/10</span>
                </div>
              </HeroStat>
            )}
            <HeroStat label="Mine" rune="★" sub={lookupFailed ? (
                <span role="alert" style={{ display: 'flex', flexDirection: 'column', alignItems: isCompact ? 'center' : 'flex-start', gap: 8 }}>
                  <span style={{ color: C.red }}>Couldn’t check your list</span>
                  <button type="button" onClick={retryLookup} style={{ minHeight: 44, padding: '0 16px', borderRadius: 999, cursor: 'pointer', color: C.primary, background: `${C.primary}14`, border: `1px solid ${C.primary}55`, fontFamily: FONT.display, fontSize: 10, fontWeight: 600, letterSpacing: '0.2em' }}>RETRY</button>
                </span>
              ) : myEntry?.rating
              ? <span style={{ color: myRatingColor(myEntry.rating), fontFamily: FONT.display, letterSpacing: '0.1em' }}>{ratingLabel(myEntry.rating)}</span>
              : !myEntry && entryKnown ? 'Not in list' : null}
            >
              <div title={myEntry?.rating ? ratingLabel(myEntry.rating) : undefined} style={{ display: 'flex', alignItems: 'baseline', gap: 4, justifyContent: isCompact ? 'center' : 'flex-start' }}>
                <span style={{ fontFamily: FONT.display, fontSize: isCompact ? 34 : 42, fontWeight: 700, color: myRatingColor(myEntry?.rating), lineHeight: 1, transition: 'color .3s' }}>
                  {myEntry?.rating || '—'}
                </span>
                <span style={{ fontSize: 12, color: C.textDim }}>/10</span>
              </div>
            </HeroStat>
          </div>

          {/* Seasons / Episodes / Runtime / My Progress */}
          {(data.number_of_seasons > 0 || data.number_of_episodes > 0 || runtime || filmLength || myProg.show) && (
            <div style={{ display: 'flex', gap: isCompact ? 22 : 34, flexWrap: 'wrap', justifyContent: isCompact ? 'center' : 'flex-start', paddingTop: 16, borderTop: '1px solid rgba(255,255,255,0.07)', width: isCompact ? '100%' : 'auto' }}>
              {[
                data.number_of_seasons > 0  && { label: 'Seasons',  value: data.number_of_seasons,  rune: 'ᚢ' },
                data.number_of_episodes > 0 && { label: 'Episodes', value: data.number_of_episodes, rune: 'ᚹ' },
                runtime                     && { label: 'Runtime',  value: `${runtime}m`,           rune: 'ᛏ' },
                filmLength                  && { label: 'Runtime',  value: filmLength,              rune: 'ᛏ' },
                myProg.show && { label: 'My Progress', value: mySeason ? progressLabel(myEntry) : myProg.hasTotal ? `${myProg.current}/${myProg.total}` : `${myProg.current} / ?`, rune: 'ᛗ', color: tColor, pct: myProg.pct },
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
              {data.genres.map((g) => (
                <span key={g.id} style={{ fontSize: 10.5, letterSpacing: '0.1em', color: C.text, padding: '5px 13px', borderRadius: 999, border: '1px solid rgba(255,255,255,0.1)', background: 'rgba(255,255,255,0.04)', fontFamily: FONT.display }}>
                  {g.name}
                </span>
              ))}
            </div>
          )}

          {/* Networks */}
          {data.networks?.length > 0 && (
            <div style={{ fontSize: 13, color: C.textDim, letterSpacing: '0.04em', display: 'flex', alignItems: 'baseline', gap: 8, justifyContent: isCompact ? 'center' : 'flex-start', minWidth: 0, maxWidth: '100%' }}>
              <span aria-hidden="true" style={{ color: C.gold, fontFamily: FONT.display, fontSize: 14, flexShrink: 0 }}>ᚾ</span>
              <span style={{ color: C.textMuted, overflowWrap: 'anywhere', minWidth: 0 }}>{data.networks.map(n => n.name).join(' · ')}</span>
            </div>
          )}

          {/* Creators / directors, linking to their pages */}
          <MakersLine label={isFilm ? 'Directed by' : 'Created by'} people={makers} isCompact={isCompact} />
        </div>
      </div>
    </div>
  )
}
