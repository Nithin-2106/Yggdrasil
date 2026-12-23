// The Dashboard's spotlight: five of this week's trending titles, laid out
// by the shared DashSpotlight (the same banner as in the other realms, in
// this one's colours). It shares the Trending rail's (cached) request.
import { useEffect, useState } from 'react'
import axios from 'axios'
import { infoPath, itemTitle, itemDate, tmdbImg } from './entryShared'
import { useMyList } from './myListStore'
import { itemKind } from '../../utils/tmdbRules'
import { isOfflineId } from '../../utils/offline'
import { Notice } from './MidRail'
import { GENRE_NAME } from './tmdb'
import DashSpotlight, { SpotlightSkeleton, PlusIcon } from '../../components/DashSpotlight'
import { useRealm } from './realmContext'

const SLIDES = 5

// "+ Plan to watch", or the title's status when it's already in the list
function HeroListButton({ slide, onAdded }) {
  const { C, API, STATUS_CONFIG, rune } = useRealm()
  const list = useMyList()
  const [busy, setBusy] = useState(false)
  if (!list.signedIn || !list.ready) return null
  const entry = list.find(slide.kind, slide.id)
  if (entry) {
    const cfg = STATUS_CONFIG[entry.status] || { color: C.primary, rune }
    return (
      <span className="ygg-hero-btn status" style={{ color: cfg.color, borderColor: `${cfg.color}66`, background: `${cfg.color}14` }}>
        <span className="ygg-hero-rune" aria-hidden="true">{cfg.rune}</span><span>In your list · {entry.status}</span>
      </span>
    )
  }
  const add = async () => {
    if (busy) return
    setBusy(true)
    try {
      const saved = await list.add(slide.media, slide.kind, 'Plan to Watch')
      onAdded?.()
      if (saved?._id) {
        list.showUndo(`Added “${slide.title}” as Plan to Watch`, async () => {
          await axios.delete(`${API}/${saved._id}`)
          list.removeLocal(saved._id)
          if (isOfflineId(saved._id)) list.reload() // synced since, under its real id
        })
      } else list.showMessage(`“${slide.title}” was already in your list`)
    } catch (err) {
      console.error('Spotlight add error:', err)
      list.showMessage(err.response?.data?.message || `Couldn’t add “${slide.title}”. Try again.`)
    } finally {
      setBusy(false)
    }
  }
  return (
    <button type="button" className="ygg-hero-btn alt" onClick={add} disabled={busy} aria-busy={busy || undefined} aria-label={`Add ${slide.title} as Plan to Watch`}>
      <PlusIcon /><span>{busy ? 'Adding…' : 'Plan to watch'}</span>
    </button>
  )
}

export default function DashHero({ isCompact }) {
  const { C, nav, typeLabel, realmType, rails, words } = useRealm()
  const [state, setState] = useState({ status: 'loading', items: [] })
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let live = true
    rails.loadTrending()
      .then(list => { if (live) setState({ status: 'ready', items: list || [] }) })
      .catch(err => {
        console.error('Spotlight load error:', err)
        if (live) setState({ status: 'error', items: [] })
      })
    return () => { live = false }
  }, [attempt, rails])

  if (state.status === 'loading') return <SpotlightSkeleton theme={C} />
  if (state.status === 'error') {
    return (
      <div className="mid-section" style={{ marginBottom: isCompact ? 32 : 40 }}>
        <Notice text="Couldn’t load this week’s spotlight." onRetry={() => { setState({ status: 'loading', items: [] }); setAttempt(a => a + 1) }} />
      </div>
    )
  }

  // Titles with real backdrop art first, then the rest
  const all = state.items.filter(it => it.poster_path || it.backdrop_path)
  const slides = [...all.filter(it => it.backdrop_path), ...all.filter(it => !it.backdrop_path)]
    .slice(0, SLIDES)
    .map(it => ({
      id: it.id,
      media: it,
      title: itemTitle(it),
      kind: itemKind(it),
      to: infoPath(it.id, itemKind(it)),
      art: it.backdrop_path ? tmdbImg(it.backdrop_path, isCompact ? 'w780' : 'w1280') : tmdbImg(it.poster_path, 'w780'),
      artIsCover: !it.backdrop_path,
      poster: tmdbImg(it.poster_path, 'w342'),
      score: it.vote_count >= 5 && it.vote_average > 0 ? it.vote_average.toFixed(1) : null,
      meta: [realmType(it) ? typeLabel(realmType(it)) : null, itemDate(it).slice(0, 4) || null].filter(Boolean),
      genres: (it.genre_ids || []).map(g => GENRE_NAME[g]).filter(Boolean).slice(0, 4),
      synopsis: (it.overview || '').trim(),
    }))

  return (
    <DashSpotlight
      theme={C}
      slides={slides}
      label={`Spotlight: trending ${words.all}`}
      linkState={nav}
      renderAction={(slide, onAdded) => <HeroListButton slide={slide} onAdded={onAdded} />}
    />
  )
}
