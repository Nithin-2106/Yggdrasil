// Dashboard additions: the spotlight (a rotating banner of trending titles,
// laid out by the shared DashSpotlight) and "Coming soon" (the most
// anticipated unreleased anime with a countdown). Both share one AniList
// request (useDashboardExtras in the Dashboard).
import { useState } from 'react'
import axios from 'axios'
import { C } from './theme'
import { InlineError } from './feedback'
import { infoTo } from './infoLink'
import { useAnimeList, useListStatus, addEntry, resolveId, fieldsFromMedia, showUndo, removeEntryLocal } from './listStore'
import { STATUS_CONFIG } from './entryShared'
import { plainText } from '../../utils/preview'
import { titleOf, scoreOf, FORMAT_LABEL, seasonLabel, yearOf } from './extrasUtil'
import { shortDate, startsText } from '../../utils/releaseDates'
import { MediaTile, Rail, TileSkeletons } from './extrasUi'
import DashSpotlight, { SpotlightSkeleton, PlusIcon } from '../../components/DashSpotlight'
import { SeeAllLink } from '../../components/dashboard/DashUI'

const SLIDES = 5

// "+ Plan to watch", or the title's status when it's already in the list
function HeroListButton({ slide, onAdded }) {
  const { signedIn, status } = useAnimeList()
  const inList = useListStatus(slide.id)
  const [busy, setBusy] = useState(false)
  if (!signedIn || status !== 'ready') return null
  if (inList) {
    const cfg = STATUS_CONFIG[inList] || { color: C.primary, rune: 'ᚨ' }
    return (
      <span className="ygg-hero-btn status" style={{ color: cfg.color, borderColor: `${cfg.color}66`, background: `${cfg.color}14` }}>
        <span className="ygg-hero-rune" aria-hidden="true">{cfg.rune}</span><span>In your list · {inList}</span>
      </span>
    )
  }
  const add = () => {
    if (busy) return
    const fields = fieldsFromMedia(slide.media)
    setBusy(true)
    addEntry(fields, 'Plan to Watch')
      .then(created => {
        onAdded?.()
        if (created?._id) {
          showUndo(`Added “${fields.title}” as Plan to Watch`, async () => {
            const id = resolveId(created) // added offline and synced since
            await axios.delete(`/api/media/anime/${id}`)
            removeEntryLocal(id)
          })
        } else showUndo(`“${fields.title}” was already in your list`)
      })
      .catch(() => showUndo(`Couldn’t add “${fields.title}”. Try again.`))
      .finally(() => setBusy(false))
  }
  return (
    <button type="button" className="ygg-hero-btn alt" onClick={add} disabled={busy} aria-busy={busy || undefined} aria-label={`Add ${slide.title} as Plan to Watch`}>
      <PlusIcon /><span>{busy ? 'Adding…' : 'Plan to watch'}</span>
    </button>
  )
}

/** The rotating spotlight at the top of the Dashboard. */
export function DashboardSpotlight({ extras }) {
  if (extras.status === 'error') {
    return <InlineError message="Couldn’t load the spotlight from AniList." onRetry={extras.retry} style={{ marginBottom: 40 }} />
  }
  if (extras.status !== 'ready') return <SpotlightSkeleton theme={C} />

  const all = extras.data?.spotlight || []
  // Titles with real banner art first, then the rest
  const slides = [...all.filter(m => m.bannerImage), ...all.filter(m => !m.bannerImage)]
    .filter(m => m.coverImage?.large || m.coverImage?.extraLarge)
    .slice(0, SLIDES)
    .map(m => ({
      id: m.id,
      media: m,
      title: titleOf(m),
      to: infoTo(m.id),
      art: m.bannerImage || m.coverImage?.extraLarge || m.coverImage?.large,
      artIsCover: !m.bannerImage,
      poster: m.coverImage?.large || m.coverImage?.extraLarge,
      score: scoreOf(m),
      meta: [FORMAT_LABEL[m.format] || m.format, yearOf(m), m.episodes ? `${m.episodes} eps` : null].filter(Boolean),
      genres: (m.genres || []).slice(0, 4),
      synopsis: plainText(m.description),
    }))

  return (
    <DashSpotlight
      theme={C}
      slides={slides}
      label="Spotlight: trending anime"
      renderAction={(slide, onAdded) => <HeroListButton slide={slide} onAdded={onAdded} />}
    />
  )
}

/**
 * Most anticipated titles that haven't started yet. `Header` is the
 * Dashboard's section header, so this row looks like every other one.
 */
export function ComingSoonSection({ extras, isCompact, Header }) {
  const w = isCompact ? 124 : 150
  const seeAll = <SeeAllLink to="/alfheim?page=Archive&tab=upcoming" label="See all upcoming anime" />
  if (extras.status === 'error') {
    return (
      <section style={{ marginBottom: isCompact ? 44 : 64 }}>
        <Header title="Coming Soon" rune="ᚾ" right={seeAll} isCompact={isCompact} />
        <InlineError message="Couldn’t load upcoming titles from AniList." onRetry={extras.retry} />
      </section>
    )
  }
  const items = (extras.data?.soon || []).filter(m => m.coverImage)
  if (extras.status === 'ready' && !items.length) return null
  return (
    <section className="alf-section" style={{ marginBottom: isCompact ? 44 : 64 }} aria-label="Coming soon">
      <Header title="Coming Soon" rune="ᚾ" count={items.length} right={seeAll} isCompact={isCompact} />
      {extras.status !== 'ready'
        ? <TileSkeletons count={isCompact ? 4 : 7} width={w} isCompact={isCompact} />
        : (
          <Rail bleed label="Coming soon" isCompact={isCompact}>
            {items.map(m => {
              const when = startsText(m.startDate, seasonLabel(m.season, m.seasonYear))
              const exact = shortDate(m.startDate)
              return (
                <MediaTile
                  key={m.id} media={m} width={w} corner={when}
                  sub={[FORMAT_LABEL[m.format] || m.format, exact && exact !== when ? exact : m.popularity ? `${m.popularity.toLocaleString()} waiting` : null].filter(Boolean).join(' · ')}
                />
              )
            })}
          </Rail>
        )}
    </section>
  )
}
