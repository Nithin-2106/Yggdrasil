// Rankings: AniList's top rated, most popular and trending manga as a
// numbered list, filtered by type and genre (both kept in the URL). Fifty
// at a time; "Show more" adds the next fifty, one request at a time.
import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { useIsCompact } from '../../hooks/useMediaQuery'
import { usePageTitle } from '../../hooks/usePageTitle'
import { useAuth } from '../../context/AuthContext'
import { detectMangaType, getTitle, formatScore } from '../../utils/anilistSearch'
import { C, FONT, TYPE_COLOR, RANK_COLOR } from './theme'
import { ErrorNotice, AniListBusyNote } from './StatusNotes'
import { useUrlParams, pick } from './urlState'
import { infoPath, apiPosterProps, cardCover, pagePath } from './links'
import { useMangaList } from './listCache'
import { useListEntry } from './listIndex'
import { STATUS_CONFIG } from './entryStatus'
import { QuickMenu } from './quickActions'
import { readAdultPref } from './adultPref'
import { fetchRankings, RANKINGS_PER_PAGE } from './anilistExtra'
import { visibleMedia, authorLine, compactNumber, GENRES } from './extraUtil'
import { SectionHead, ShowMoreButton, PosterPlaceholder, MoreLink } from './extras'

const TABS = [
  { key: 'top',      label: 'Top rated',    rune: 'ᛏ', sort: 'SCORE_DESC' },
  { key: 'popular',  label: 'Most popular', rune: 'ᚠ', sort: 'POPULARITY_DESC' },
  { key: 'trending', label: 'Trending',     rune: 'ᚦ', sort: 'TRENDING_DESC' },
]
const TYPES = [
  { key: 'all',    label: 'All',    country: null, color: C.silver },
  { key: 'manga',  label: 'Manga',  country: 'JP', color: TYPE_COLOR.Manga },
  { key: 'manhwa', label: 'Manhwa', country: 'KR', color: TYPE_COLOR.Manhwa },
  { key: 'manhua', label: 'Manhua', country: 'CN', color: TYPE_COLOR.Manhua },
]
function RankRow({ item, rank, isCompact }) {
  const { entry } = useListEntry(item.id)
  const type = detectMangaType(item)
  const tColor = TYPE_COLOR[type] || C.primary
  const title = getTitle(item)
  const score = formatScore(item.averageScore)
  const author = authorLine(item)
  const status = entry ? STATUS_CONFIG[entry.status] : null
  const rankColor = rank <= 3 ? RANK_COLOR[rank - 1] : C.textDim
  return (
    <li className="val-x-rank-row" style={{ listStyle: 'none' }}>
      <span className="val-x-rank-num" style={{ color: rankColor, textShadow: rank <= 3 ? `0 0 18px ${rankColor}66` : 'none' }}>
        <span className="val-sr">Rank </span>{rank}
      </span>
      <span className="val-x-rank-thumb" aria-hidden="true">
        {cardCover(item) ? <img {...apiPosterProps(item, isCompact ? '52px' : '64px')} alt="" loading="lazy" /> : <PosterPlaceholder size={18} />}
      </span>
      <span style={{ minWidth: 0, display: 'flex', flexDirection: 'column', gap: 5 }}>
        <Link to={infoPath(item.id)} className="val-x-rank-link" style={{ fontSize: isCompact ? 14 : 16, fontWeight: 600, color: C.text, lineHeight: 1.3, overflow: 'hidden', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflowWrap: 'anywhere' }}>
          {title}
        </Link>
        <span style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', fontSize: 11, fontFamily: FONT.display, letterSpacing: '0.08em' }}>
          <span style={{ color: tColor, fontWeight: 700 }}>{type}</span>
          {item.startDate?.year && <span style={{ color: C.textDim }}>{item.startDate.year}</span>}
          {item.chapters > 0 && <span style={{ color: C.textDim }}>{item.chapters} ch</span>}
          {status && (
            <span style={{ color: status.color, display: 'inline-flex', alignItems: 'center', gap: 4, fontWeight: 700 }}>
              <span aria-hidden="true">{status.rune}</span><span className="val-sr">In your list: </span>{entry.status}
            </span>
          )}
        </span>
        {author && <span style={{ fontFamily: FONT.story, fontStyle: 'italic', fontSize: 14.5, color: C.textMuted, overflowWrap: 'anywhere' }}>by {author}</span>}
      </span>
      <span className="val-x-rank-stats">
        {score && parseFloat(score) > 0 && (
          <span style={{ display: 'flex', flexDirection: 'column' }}>
            <span style={{ fontSize: isCompact ? 14 : 18, fontWeight: 700, color: C.gold }}>★ {score}</span>
            {!isCompact && <span style={{ fontSize: 9, letterSpacing: '0.2em', color: C.textDim }}>SCORE</span>}
          </span>
        )}
        {item.popularity > 0 && (
          <span style={{ display: 'flex', flexDirection: 'column' }} title={`${item.popularity.toLocaleString()} readers on AniList`}>
            <span style={{ fontSize: isCompact ? 13 : 16, fontWeight: 700, color: C.crystal }}>{compactNumber(item.popularity)}{isCompact && <span style={{ fontSize: 10, color: C.textDim, fontWeight: 400 }}> readers</span>}</span>
            {!isCompact && <span style={{ fontSize: 9, letterSpacing: '0.2em', color: C.textDim }}>READERS</span>}
          </span>
        )}
        <span style={{ position: 'relative', zIndex: 2, width: 44, height: 44 }}>
          <QuickMenu entry={entry} media={item} title={title} ring={30} style={{ position: 'relative' }} />
        </span>
      </span>
    </li>
  )
}

export default function RankingsPage() {
  const isCompact = useIsCompact()
  const { user, loading: authLoading } = useAuth()
  useMangaList(user, authLoading)
  const [params, update] = useUrlParams()
  const tab = pick(params, 'tab', TABS.map(t => t.key), 'top')
  const type = pick(params, 'type', TYPES.map(t => t.key), 'all')
  const genre = pick(params, 'genre', GENRES, '')
  const includeAdult = readAdultPref()
  const mode = TABS.find(t => t.key === tab)
  const typeDef = TYPES.find(t => t.key === type)
  const key = [tab, type, genre, includeAdult].join('|')
  usePageTitle('Rankings · Valhalla')

  const [view, setView] = useState({ key: null, items: [], page: 0, hasNext: false, status: 'loading' })
  const [attempt, setAttempt] = useState(0)
  const reqKey = useRef(key)
  useEffect(() => { reqKey.current = key }, [key])

  const opts = { sort: mode.sort, country: typeDef.country, genre: genre || null, includeAdult }

  useEffect(() => {
    let live = true
    fetchRankings({ sort: mode.sort, country: typeDef.country, genre: genre || null, includeAdult }, 1)
      .then(res => { if (live) setView({ key, items: res.media, page: 1, hasNext: res.hasNextPage, status: 'idle' }) })
      .catch(() => { if (live) setView(v => ({ ...v, key, status: 'error' })) })
    return () => { live = false }
  }, [key, attempt]) // eslint-disable-line react-hooks/exhaustive-deps

  const more = () => {
    if (view.key !== key || (view.status !== 'idle' && view.status !== 'moreError') || !view.hasNext) return
    const snapKey = key
    const next = view.page + 1
    setView(v => ({ ...v, status: 'more' }))
    fetchRankings(opts, next)
      .then(res => {
        if (reqKey.current !== snapKey) return
        setView(v => {
          if (v.key !== snapKey) return v
          const seen = new Set(v.items.map(i => i.id))
          return { ...v, items: [...v.items, ...res.media.filter(i => !seen.has(i.id))], page: next, hasNext: res.hasNextPage, status: 'idle' }
        })
      })
      .catch(() => { if (reqKey.current === snapKey) setView(v => ({ ...v, status: 'moreError' })) })
  }

  // Ranks count every title AniList returned (adult ones are already left
  // out on AniList's side unless the reader opted in); titles without a
  // cover still keep their place.
  const items = visibleMedia(view.key === key ? view.items : [], { needCover: false })
  const loading = view.key !== key || view.status === 'loading'

  return (
    <div style={{ minWidth: 0 }}>
      <div role="tablist" aria-label="Ranking" className="hide-scroll" style={{ display: 'flex', gap: 8, overflowX: 'auto', padding: '4px 2px 8px', marginBottom: 12 }}>
        {TABS.map(t => (
          <button
            key={t.key} type="button" role="tab" className="val-x-chip" aria-selected={tab === t.key}
            onClick={() => update({ tab: t.key === 'top' ? null : t.key })}
            style={{ minHeight: 44, padding: '0 18px', fontSize: 11 }}
          >
            <span aria-hidden="true" style={{ color: C.gold }}>{t.rune}</span>{t.label}
          </button>
        ))}
      </div>

      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 10, marginBottom: 22 }}>
        <div role="group" aria-label="Filter by type" className="hide-scroll" style={{ display: 'flex', gap: 6, overflowX: 'auto', padding: '2px', minWidth: 0, maxWidth: '100%' }}>
          {TYPES.map(t => (
            <button key={t.key} type="button" className="val-x-chip" aria-pressed={type === t.key}
              onClick={() => update({ type: t.key === 'all' ? null : t.key })}
              style={type === t.key ? { color: t.color, borderColor: `${t.color}99` } : undefined}
            >{t.label}</button>
          ))}
        </div>
        <label style={{ display: 'inline-flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
          <span style={{ fontFamily: FONT.display, fontSize: 10, letterSpacing: '0.22em', color: C.textMuted, textTransform: 'uppercase' }}>Genre</span>
          <select
            value={genre}
            onChange={e => update({ genre: e.target.value || null })}
            style={{ minHeight: 40, padding: '0 12px', borderRadius: 999, background: 'rgba(16,11,8,0.85)', color: C.text, border: `1px solid ${C.borderGold}`, fontFamily: FONT.display, fontSize: 12, maxWidth: '100%' }}
          >
            <option value="">Any genre</option>
            {GENRES.map(g => <option key={g} value={g}>{g}</option>)}
          </select>
        </label>
      </div>

      <SectionHead
        title={`${mode.label}${type !== 'all' ? ` ${typeDef.label}` : ''}${genre ? ` · ${genre}` : ''}`}
        rune={mode.rune}
        isCompact={isCompact}
        right={<MoreLink to={`${pagePath('Browse')}&sort=${tab === 'top' ? 'toprated' : tab === 'popular' ? 'popular' : 'trending'}${type !== 'all' ? `&type=${type}` : ''}${genre ? `&genres=${encodeURIComponent(genre)}` : ''}`}>As covers</MoreLink>}
      />

      {loading && <AniListBusyNote style={{ marginBottom: 14 }} />}

      {view.key === key && view.status === 'error' ? (
        <ErrorNotice message="Couldn't load the rankings from AniList." onRetry={() => { setView(v => ({ ...v, status: 'loading' })); setAttempt(a => a + 1) }} />
      ) : loading ? (
        <ol style={{ margin: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: 10 }} aria-busy="true">
          {Array.from({ length: 8 }, (_, i) => <li key={i} className="val-x-shimmer" style={{ listStyle: 'none', height: isCompact ? 100 : 120, borderRadius: 14 }} />)}
        </ol>
      ) : items.length === 0 ? (
        <div style={{ fontFamily: FONT.story, fontStyle: 'italic', fontSize: 19, color: C.textMuted, textAlign: 'center', padding: '48px 16px' }}>
          No titles are ranked for this combination.
        </div>
      ) : (
        <ol aria-label={mode.label} style={{ margin: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: 10 }}>
          {items.map((item, i) => <RankRow key={item.id} item={item} rank={i + 1} isCompact={isCompact} />)}
        </ol>
      )}

      {view.key === key && view.status === 'moreError' && (
        <ErrorNotice compact message="Couldn't load more of the rankings." onRetry={more} style={{ marginTop: 20 }} />
      )}
      {!loading && view.hasNext && view.status !== 'moreError' && view.status !== 'error' && (
        <div style={{ display: 'flex', justifyContent: 'center', margin: '28px 0 40px' }}>
          <ShowMoreButton onClick={more} busy={view.status === 'more'}>Show {RANKINGS_PER_PAGE} more</ShowMoreButton>
        </div>
      )}
    </div>
  )
}
