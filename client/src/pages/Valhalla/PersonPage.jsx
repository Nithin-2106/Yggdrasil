// A person from AniList (author, artist…): photo, names, occupations, years
// active, home town, birthday, the description (spoilers hidden) and their
// manga works as cover links, filterable by Story / Art / Story & Art.
import { useMemo, useState } from 'react'
import { useIsCompact } from '../../hooks/useMediaQuery'
import { usePageTitle } from '../../hooks/usePageTitle'
import { useAuth } from '../../context/AuthContext'
import { C, FONT } from './theme'
import ProfileHero from './ProfileHero'
import { useCreditPages } from './useCreditPages'
import { ErrorNotice, AniListBusyNote } from './StatusNotes'
import { useMangaList } from './listCache'
import { fetchStaff } from './anilistExtra'
import { visibleMedia, roleGroup, mergeRoles } from './extraUtil'
import { shortDate } from '../../utils/releaseDates'
import { SectionHead, CoverCard, SkeletonCard, ShowMoreButton, BackButton, FactTile } from './extras'
import RichText from './RichText'
import { hasDescription } from './richTextUtil'

const ROLE_FILTERS = ['All', 'Story & Art', 'Story', 'Art']
const ROLE_COLOR = { 'Story & Art': C.gold, Story: C.primary, Art: C.aurora, Other: C.textDim }
const pickStaffMedia = s => s?.staffMedia

function yearsActiveText(years, death) {
  const [from, to] = years || []
  if (!from) return null
  if (to) return `${from} – ${to}`
  if (death?.year) return `${from} – ${death.year}`
  return `${from} – present`
}

export default function PersonPage({ personId, onBack }) {
  const isCompact = useIsCompact()
  const { user, loading: authLoading } = useAuth()
  useMangaList(user, authLoading)
  const id = /^[1-9]\d{0,9}$/.test(String(personId ?? '')) ? Number(personId) : null
  const data = useCreditPages(fetchStaff, id, pickStaffMedia)
  const info = data.info
  const [role, setRole] = useState('All')
  usePageTitle(info?.name?.full ? `${info.name.full} · Valhalla` : 'Person · Valhalla')

  // One card per title, its roles merged ("Story" + "Art" = "Story & Art")
  const works = useMemo(() => {
    const byId = new Map()
    for (const e of data.edges) {
      if (!e?.node) continue
      const cur = byId.get(e.node.id) || { media: e.node, roles: [], raw: [] }
      cur.roles.push(roleGroup(e.staffRole))
      if (e.staffRole) cur.raw.push(e.staffRole)
      byId.set(e.node.id, cur)
    }
    const visible = new Set(visibleMedia([...byId.values()].map(w => w.media)).map(m => m.id))
    return [...byId.values()]
      .filter(w => visible.has(w.media.id))
      .map(w => ({ ...w, group: mergeRoles(w.roles) }))
  }, [data.edges])

  if (!id) {
    return (
      <div>
        <BackButton onBack={onBack} />
        <ErrorNotice message="That person link isn't valid." />
      </div>
    )
  }
  if (data.status === 'loading') {
    return (
      <div>
        <AniListBusyNote style={{ marginBottom: 18 }} />
        <div className="val-x-shimmer" style={{ height: isCompact ? 420 : 340, borderRadius: 24, marginBottom: 40 }} />
      </div>
    )
  }
  if (!info) {
    return (
      <div>
        <BackButton onBack={onBack} />
        <ErrorNotice message="Couldn't load this person from AniList." onRetry={data.retry} />
      </div>
    )
  }

  const counts = { All: works.length }
  for (const w of works) counts[w.group] = (counts[w.group] || 0) + 1
  const shown = role === 'All' ? works : works.filter(w => w.group === role)
  const birthday = shortDate(info.dateOfBirth)
  const died = shortDate(info.dateOfDeath)
  const facts = [
    info.primaryOccupations?.length && { label: 'Occupation', value: info.primaryOccupations.join(', '), rune: 'ᚲ' },
    yearsActiveText(info.yearsActive, info.dateOfDeath) && { label: 'Years active', value: yearsActiveText(info.yearsActive, info.dateOfDeath), rune: 'ᛃ' },
    info.homeTown && { label: 'Home town', value: info.homeTown, rune: 'ᚱ' },
    birthday && { label: 'Birthday', value: birthday, rune: 'ᛞ' },
    died && { label: 'Died', value: died, rune: 'ᛁ' },
    info.gender && { label: 'Gender', value: info.gender, rune: 'ᛗ' },
  ].filter(Boolean)

  return (
    <div style={{ animation: 'fadeIn .45s ease', minWidth: 0 }}>
      <BackButton onBack={onBack} />
      <ProfileHero
        kind="Person" image={info.image?.large} name={info.name?.full} native={info.name?.native}
        alt={(info.name?.alternative || []).filter(Boolean)} favourites={info.favourites} isCompact={isCompact}
      >
        {facts.length > 0 && (
          <div style={{ display: 'grid', gridTemplateColumns: `repeat(auto-fill, minmax(${isCompact ? 130 : 160}px, 1fr))`, gap: 10, width: '100%', textAlign: 'left' }}>
            {facts.map(f => <FactTile key={f.label} label={f.label} rune={f.rune}>{f.value}</FactTile>)}
          </div>
        )}
      </ProfileHero>

      {hasDescription(info.description) && (
        <section className="val-section" style={{ marginBottom: isCompact ? 40 : 56 }}>
          <SectionHead title="About" rune="ᛊ" isCompact={isCompact} />
          <RichText text={info.description} />
        </section>
      )}

      <section className="val-section" style={{ marginBottom: 40 }}>
        <SectionHead title="Manga works" rune="ᚾ" count={works.length} isCompact={isCompact} />
        {works.length > 0 && (
          <div role="group" aria-label="Filter works by role" className="hide-scroll" style={{ display: 'flex', gap: 8, overflowX: 'auto', padding: '4px 2px 6px', marginBottom: 18 }}>
            {ROLE_FILTERS.filter(r => r === 'All' || counts[r]).map(r => (
              <button key={r} type="button" className="val-x-chip" aria-pressed={role === r} onClick={() => setRole(r)}>
                {r}<span style={{ opacity: 0.7 }}>{counts[r] || 0}</span>
              </button>
            ))}
          </div>
        )}
        {works.length === 0 && !data.hasNext ? (
          <div style={{ fontFamily: FONT.story, fontStyle: 'italic', fontSize: 18, color: C.textMuted, padding: '20px 0' }}>
            {data.edges.length
              ? 'Their manga credits are hidden: 18+ titles are off, or they have no cover yet.'
              : 'No manga credits on AniList — this person may only work in anime.'}
          </div>
        ) : shown.length === 0 ? (
          <div style={{ fontFamily: FONT.story, fontStyle: 'italic', fontSize: 17, color: C.textMuted, padding: '12px 0' }}>
            No {role === 'All' ? '' : `${role.toLowerCase()} `}credits to show yet. Load more to keep looking.
          </div>
        ) : (
          <div style={{ display: 'grid', gridTemplateColumns: `repeat(auto-fill, minmax(${isCompact ? 104 : 150}px, 1fr))`, gap: isCompact ? '18px 10px' : '26px 16px' }}>
            {shown.map(w => (
              <CoverCard key={w.media.id} item={w.media} isCompact={isCompact} label={w.raw.join(', ')}
                sub={<span style={{ color: ROLE_COLOR[w.group] }}>{w.group === 'Other' ? (w.raw[0] || 'Credit') : w.group}{w.media.startDate?.year ? ` · ${w.media.startDate.year}` : ''}</span>}
              />
            ))}
            {data.status === 'more' && Array.from({ length: 6 }, (_, i) => <SkeletonCard key={`s${i}`} />)}
          </div>
        )}
        {data.status === 'moreError' && (
          <ErrorNotice compact message="Couldn't load more works." onRetry={data.more} style={{ marginTop: 20 }} />
        )}
        {data.hasNext && data.status !== 'moreError' && (
          <div style={{ display: 'flex', justifyContent: 'center', marginTop: 28 }}>
            <ShowMoreButton onClick={data.more} busy={data.status === 'more'} />
          </div>
        )}
      </section>
    </div>
  )
}
