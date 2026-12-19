// Rankings: top rated of all time, most popular, top of this season and of
// this year, with genre / format / length / status filters kept in the URL
// (?page=Rankings&tab=…&genre=…&format=…&length=short&status=finished).
// 50 per page; "Show more" loads the next 50 (never automatically).
import { useState, useEffect, useRef } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { usePageTitle } from '../../hooks/usePageTitle'
import { C, FONT, RANK_COLOR } from './theme'
import { ErrorNotice, InlineError, BusyNote } from './feedback'
import { fetchRankings, RANK_TABS, RANK_FORMATS, GENRES } from './alfheimExtraQueries'
import { titleOf, yearOf, scoreOf, compactNumber, currentSeason, seasonLabel, FORMAT_LABEL } from './extrasUtil'
import { infoTo } from './infoLink'
import { useListStatus } from './listStore'
import { STATUS_CONFIG } from './entryShared'
import QuickMenu from './QuickMenu'
import { anilistPosterProps, ratingColor } from '../../utils/display'
import { SectionHead, MoreButton, ImageFallback } from './extrasUi'

// What's loaded per view, kept for the tab's lifetime so Back finds it
const memory = new Map()

const validTab = v => (RANK_TABS.some(t => t.key === v) ? v : 'top')
const validFormat = v => (RANK_FORMATS.some(f => f.key === v) ? v : '')
const validGenre = v => (GENRES.includes(v) ? v : '')

function MyStatus({ id }) {
  const status = useListStatus(id)
  if (!status) return null
  const cfg = STATUS_CONFIG[status] || { color: C.primary, rune: 'ᚨ' }
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, color: cfg.color, fontWeight: 700 }}>
      <span aria-hidden="true">{cfg.rune}</span>{status}
    </span>
  )
}

function RankRow({ item, rank }) {
  const title = titleOf(item)
  const year = yearOf(item)
  const score = scoreOf(item)
  const studio = (item.studios?.nodes || []).map(s => s.name).slice(0, 2).join(', ')
  const rankColor = rank <= 3 ? RANK_COLOR[rank - 1] : rank <= 10 ? C.gold : C.textDim
  const meta = [FORMAT_LABEL[item.format] || item.format, year, item.episodes ? `${item.episodes} eps` : null].filter(Boolean)
  return (
    <li className="alf-x-rank">
      <div className="alf-x-rank-n" style={{ color: rankColor, textShadow: rank <= 3 ? `0 0 18px ${rankColor}66` : 'none' }} aria-label={`Rank ${rank}`}>{rank}</div>
      <Link to={infoTo(item.id)} className="alf-x-rank-cover" tabIndex={-1} aria-hidden="true">
        {item.coverImage ? <img {...anilistPosterProps(item.coverImage, '60px')} alt="" loading="lazy" /> : <ImageFallback size={18} />}
      </Link>
      <div style={{ minWidth: 0 }}>
        <Link to={infoTo(item.id)} className="alf-x-rank-title">{title}</Link>
        <div className="alf-x-rank-meta">
          {meta.map((m, i) => <span key={i}>{m}</span>)}
          <MyStatus id={item.id} />
        </div>
        <div className="alf-x-rank-meta alf-x-rank-mobile">
          {score && <span style={{ color: ratingColor(Number(score)) || C.gold, fontWeight: 700 }}>★ {score}</span>}
          {item.popularity > 0 && <span>{compactNumber(item.popularity)} members</span>}
          {studio && <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: '100%' }}>{studio}</span>}
        </div>
      </div>
      <div className="alf-x-rank-stat alf-x-rank-wide">
        <b style={{ color: score ? (ratingColor(Number(score)) || C.gold) : C.textDim }}>{score ? `★ ${score}` : '—'}</b>
        <span>Score</span>
      </div>
      <div className="alf-x-rank-stat alf-x-rank-wide">
        <b style={{ color: C.crystal }}>{item.popularity ? compactNumber(item.popularity) : '—'}</b>
        <span>Members</span>
      </div>
      <div className="alf-x-rank-studio alf-x-rank-wide" title={studio || undefined}>{studio || '—'}</div>
      <div style={{ display: 'flex', justifyContent: 'center' }}>
        <QuickMenu media={item} />
      </div>
    </li>
  )
}

export default function RankingsPage() {
  usePageTitle('Rankings · Alfheim')
  const [params, setParams] = useSearchParams()
  const tab = validTab(params.get('tab'))
  const genre = validGenre(params.get('genre'))
  const format = validFormat(params.get('format'))
  const length = params.get('length') === 'short' ? 'short' : ''
  const status = params.get('status') === 'finished' ? 'finished' : ''
  const key = [tab, genre, format, length, status].join('|')

  const [st, setSt] = useState(() => memory.get(key) || { key, items: [], page: 0, hasNext: false, status: 'loading', more: 'idle' })
  if (st.key !== key) setSt(memory.get(key) || { key, items: [], page: 0, hasNext: false, status: 'loading', more: 'idle' })
  const [retry, setRetry] = useState(0)
  const active = useRef(key)
  useEffect(() => { active.current = key }, [key])

  useEffect(() => {
    if (st.key !== key || st.status !== 'loading') return undefined
    let cancelled = false
    fetchRankings({ tab, genre, format, length, status }, 1)
      .then(res => { if (!cancelled) setSt({ key, items: res.items, page: 1, hasNext: res.hasNext, status: 'ready', more: 'idle' }) })
      .catch(() => { if (!cancelled) setSt(s => (s.key === key ? { ...s, status: 'error' } : s)) })
    return () => { cancelled = true }
  }, [key, st.key, st.status, retry, tab, genre, format, length, status])

  useEffect(() => { if (st.status === 'ready') memory.set(st.key, { ...st, more: 'idle' }) }, [st])

  const set = patch => setParams(prev => {
    const next = new URLSearchParams(prev)
    next.set('page', 'Rankings')
    for (const [k, v] of Object.entries(patch)) { if (!v || (k === 'tab' && v === 'top')) next.delete(k); else next.set(k, v) }
    return next
  }, { replace: true })

  const loadMore = () => {
    if (st.more === 'loading' || !st.hasNext) return
    const reqKey = key
    const page = st.page + 1
    setSt(s => ({ ...s, more: 'loading' }))
    fetchRankings({ tab, genre, format, length, status }, page)
      .then(res => setSt(s => {
        if (s.key !== reqKey || active.current !== reqKey) return s
        const seen = new Set(s.items.map(i => i.id))
        return { ...s, items: [...s.items, ...res.items.filter(i => !seen.has(i.id))], page, hasNext: res.hasNext, more: 'idle' }
      }))
      .catch(() => setSt(s => (s.key === reqKey ? { ...s, more: 'error' } : s)))
  }

  const filtered = !!(genre || format || length || status)
  const { season, year } = currentSeason()
  const tabInfo = RANK_TABS.find(t => t.key === tab)
  const heading = tab === 'season' ? `Top of ${seasonLabel(season, year)}` : tab === 'year' ? `Top of ${year}` : tabInfo.label

  return (
    <div className="alf-section" style={{ minWidth: 0 }}>
      <div className="alf-x-seg" role="group" aria-label="Ranking" style={{ marginBottom: 16 }}>
        {RANK_TABS.map(t => (
          <button key={t.key} type="button" aria-pressed={tab === t.key} onClick={() => set({ tab: t.key })}>
            <span aria-hidden="true">{t.rune}</span>{t.label}
          </button>
        ))}
      </div>

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center', marginBottom: 24 }}>
        <select className="alf-x-select" aria-label="Genre" value={genre} onChange={e => set({ genre: e.target.value })}>
          <option value="">All genres</option>
          {GENRES.map(g => <option key={g} value={g}>{g}</option>)}
        </select>
        <select className="alf-x-select" aria-label="Format" value={format} onChange={e => set({ format: e.target.value })}>
          <option value="">All formats</option>
          {RANK_FORMATS.map(f => <option key={f.key} value={f.key}>{f.label}</option>)}
        </select>
        <select className="alf-x-select" aria-label="Length" value={length} onChange={e => set({ length: e.target.value })}>
          <option value="">Any length</option>
          <option value="short">Short (13 eps or fewer)</option>
        </select>
        <select className="alf-x-select" aria-label="Airing status" value={status} onChange={e => set({ status: e.target.value })}>
          <option value="">Any status</option>
          <option value="finished">Finished airing</option>
        </select>
        {filtered && (
          <button type="button" className="alf-x-btn" onClick={() => set({ genre: '', format: '', length: '', status: '' })} style={{ color: C.textMuted, borderColor: 'rgba(255,255,255,0.14)', background: 'transparent' }}>
            Clear filters
          </button>
        )}
      </div>

      <SectionHead title={heading} rune={tabInfo.rune} count={st.status === 'ready' ? st.items.length : 0} />
      <BusyNote active={st.status === 'loading' || st.more === 'loading'} style={{ marginBottom: 14 }} />

      {st.status === 'loading' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }} aria-hidden="true">
          {Array.from({ length: 8 }).map((_, i) => <div key={i} className="alf-x-shimmer" style={{ height: 110, borderRadius: 14 }} />)}
        </div>
      )}
      {st.status === 'error' && (
        <ErrorNotice message="AniList could not be reached. The rankings did not load." onRetry={() => { setSt(s => ({ ...s, status: 'loading' })); setRetry(r => r + 1) }} />
      )}
      {st.status === 'ready' && !st.items.length && (
        <div style={{ textAlign: 'center', padding: '48px 16px', fontFamily: FONT.story, fontStyle: 'italic', fontSize: 19, color: C.textMuted }}>
          No titles rank here yet{filtered ? ' with these filters' : ''}.
        </div>
      )}
      {st.status === 'ready' && st.items.length > 0 && (
        <ol style={{ listStyle: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: 10 }}>
          {st.items.map((item, i) => <RankRow key={item.id} item={item} rank={i + 1} />)}
        </ol>
      )}
      {st.status === 'ready' && st.more === 'error' && <InlineError message="Couldn’t load more from AniList." onRetry={loadMore} style={{ marginTop: 18 }} />}
      {st.status === 'ready' && st.hasNext && st.more !== 'error' && (
        <div style={{ paddingBottom: 40 }}><MoreButton onClick={loadMore} loading={st.more === 'loading'} label="Show 50 more" /></div>
      )}
    </div>
  )
}
