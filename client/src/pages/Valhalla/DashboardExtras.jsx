// The Dashboard's spotlight (a rotating banner of trending titles, laid out
// by the shared DashSpotlight, the same as in the other realms) and Coming
// soon (the most-anticipated titles not out yet). Both come from one AniList
// request, kept on this device for a few hours.
import { useState } from 'react'
import { detectMangaType, getTitle, getCover, formatScore } from '../../utils/anilistSearch'
import { plainText } from '../../utils/preview'
import { C, FONT } from './theme'
import { ErrorNotice } from './StatusNotes'
import { infoPath, cardCover } from './links'
import { useListEntry } from './listIndex'
import { STATUS_CONFIG } from './entryStatus'
import { addFromMedia } from './listActions'
import { visibleMedia, startsText, fuzzyDateText } from './extraUtil'
import { CoverCard, Rail, RailSkeleton } from './extras'
import DashSpotlight, { SpotlightSkeleton, PlusIcon } from '../../components/DashSpotlight'
import { SeeAllLink } from '../../components/dashboard/DashUI'

const SLIDES = 5

const FORMAT_LABEL = { MANGA: 'Manga', ONE_SHOT: 'One-shot', NOVEL: 'Novel' }

// "+ Plan to read", or the title's status when it's already in the list
function HeroListButton({ slide, onAdded }) {
  const { signedIn, ready, entry, user } = useListEntry(slide.id)
  const [busy, setBusy] = useState(false)
  if (!signedIn || !ready) return null
  if (entry) {
    const cfg = STATUS_CONFIG[entry.status] || { color: C.primary, rune: 'ᚨ' }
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
      if (await addFromMedia(slide.media, 'Plan to Read', user)) onAdded?.()
    } finally { setBusy(false) }
  }
  return (
    <button type="button" className="ygg-hero-btn alt" onClick={add} disabled={busy} aria-busy={busy || undefined} aria-label={`Add ${slide.title} as Plan to Read`}>
      <PlusIcon /><span>{busy ? 'Adding…' : 'Plan to read'}</span>
    </button>
  )
}

/** The rotating spotlight at the top of the Dashboard. */
export function HeroBanner({ extras, isCompact }) {
  if (extras.status === 'error') {
    return <ErrorNotice compact message="Couldn't load the spotlight from AniList." onRetry={extras.retry} style={{ marginBottom: isCompact ? 32 : 40 }} />
  }
  if (extras.status === 'loading') return <SpotlightSkeleton theme={C} />

  // Titles with real banner art first, then the rest
  const all = visibleMedia(extras.data?.spotlight || [])
  const slides = [...all.filter(m => m.bannerImage), ...all.filter(m => !m.bannerImage)]
    .slice(0, SLIDES)
    .map(m => ({
      id: m.id,
      media: m,
      title: getTitle(m),
      to: infoPath(m.id),
      art: m.bannerImage || getCover(m),
      artIsCover: !m.bannerImage,
      poster: cardCover(m),
      score: m.averageScore > 0 ? formatScore(m.averageScore) : null,
      meta: [detectMangaType(m), m.format === 'ONE_SHOT' ? FORMAT_LABEL.ONE_SHOT : null, m.startDate?.year, m.chapters ? `${m.chapters} ch` : null].filter(Boolean),
      genres: (m.genres || []).slice(0, 4),
      synopsis: plainText(m.description),
    }))

  return (
    <DashSpotlight
      theme={C}
      slides={slides}
      label="Spotlight: trending manga"
      renderAction={(slide, onAdded) => <HeroListButton slide={slide} onAdded={onAdded} />}
    />
  )
}

/**
 * The most anticipated titles not out yet, with a countdown. `Header` is
 * the Dashboard's section header, so this row looks like every other one.
 */
export function ComingSoon({ extras, isCompact, Header }) {
  const width = isCompact ? 112 : 150
  const items = visibleMedia(extras.data?.upcoming || [])
  if (extras.status === 'error') {
    return (
      <section className="val-section" style={{ marginBottom: isCompact ? 44 : 64 }}>
        <Header title="Coming Soon" rune="ᚾ" right={<SeeAllLink to="/valhalla?page=Browse&sort=upcoming" label="See all upcoming manga" />} isCompact={isCompact} />
        <ErrorNotice compact message="Couldn't load upcoming titles from AniList." onRetry={extras.retry} />
      </section>
    )
  }
  if (extras.status === 'idle' && !items.length) return null
  return (
    <section className="val-section" style={{ marginBottom: isCompact ? 44 : 64 }} aria-label="Coming soon">
      <Header title="Coming Soon" rune="ᚾ" count={items.length} right={<SeeAllLink to="/valhalla?page=Browse&sort=upcoming" label="See all upcoming manga" />} isCompact={isCompact} />
      {extras.status === 'loading' ? <RailSkeleton width={width} count={isCompact ? 4 : 7} gap={isCompact ? 10 : 14} /> : (
        <Rail label="Coming soon" gap={isCompact ? 10 : 14}>
          {items.map(m => {
            const when = startsText(m.startDate)
            const exact = fuzzyDateText(m.startDate)
            return (
              <CoverCard
                key={m.id} item={m} width={width} isCompact={isCompact}
                label={`starts ${when}`}
                corner={<span aria-hidden="true" style={{ position: 'absolute', bottom: 7, right: 7, maxWidth: 'calc(100% - 14px)', boxSizing: 'border-box', padding: '2px 8px', borderRadius: 999, background: C.veil, border: `1px solid ${C.gold}66`, color: C.gold, fontFamily: FONT.display, fontSize: 9, fontWeight: 700, letterSpacing: '0.1em', lineHeight: 1.4, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{when}</span>}
                sub={[detectMangaType(m), exact && exact !== when ? exact : m.popularity ? `${m.popularity.toLocaleString()} waiting` : null].filter(Boolean).join(' · ')}
              />
            )
          })}
        </Rail>
      )}
    </section>
  )
}
