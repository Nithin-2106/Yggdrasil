// A character from AniList: portrait, names, a few facts, the description
// (spoilers hidden until tapped) and every manga they appear in, as cover
// links to the Info page with the reader's status when it's in their list.
import { useIsCompact } from '../../hooks/useMediaQuery'
import { usePageTitle } from '../../hooks/usePageTitle'
import { useAuth } from '../../context/AuthContext'
import { C, FONT } from './theme'
import ProfileHero from './ProfileHero'
import { useCreditPages } from './useCreditPages'
import { ErrorNotice, AniListBusyNote } from './StatusNotes'
import { useMangaList } from './listCache'
import { fetchCharacter } from './anilistExtra'
import { visibleMedia } from './extraUtil'
import { shortDate } from '../../utils/releaseDates'
import { SectionHead, CoverCard, SkeletonCard, ShowMoreButton, BackButton, FactTile } from './extras'
import RichText from './RichText'
import { hasDescription } from './richTextUtil'

const ROLE_LABEL = { MAIN: 'Main', SUPPORTING: 'Supporting', BACKGROUND: 'Background' }
const ROLE_COLOR = { MAIN: C.gold, SUPPORTING: C.aurora, BACKGROUND: C.textDim }

const pickCharacterMedia = c => c?.media

export default function CharacterPage({ characterId, onBack }) {
  const isCompact = useIsCompact()
  const { user, loading: authLoading } = useAuth()
  useMangaList(user, authLoading) // the reader's status on each appearance
  const id = /^[1-9]\d{0,9}$/.test(String(characterId ?? '')) ? Number(characterId) : null
  const data = useCreditPages(fetchCharacter, id, pickCharacterMedia)
  const info = data.info
  usePageTitle(info?.name?.full ? `${info.name.full} · Valhalla` : 'Character · Valhalla')

  if (!id) {
    return (
      <div>
        <BackButton onBack={onBack} />
        <ErrorNotice message="That character link isn't valid." />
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
        <ErrorNotice message="Couldn't load this character from AniList." onRetry={data.retry} />
      </div>
    )
  }

  // One card per title (a character can be listed twice for one title)
  const seen = new Map()
  for (const e of data.edges) {
    if (!e?.node) continue
    if (!seen.has(e.node.id)) seen.set(e.node.id, e)
  }
  const shown = visibleMedia([...seen.values()].map(e => e.node))
  const roleOf = new Map([...seen.values()].map(e => [e.node.id, e.characterRole]))
  const birthday = shortDate(info.dateOfBirth)
  const facts = [
    info.gender && { label: 'Gender', value: info.gender, rune: 'ᛗ' },
    info.age && { label: 'Age', value: info.age, rune: 'ᛃ' },
    birthday && { label: 'Birthday', value: birthday, rune: 'ᛞ' },
    info.bloodType && { label: 'Blood type', value: info.bloodType, rune: 'ᚱ' },
  ].filter(Boolean)

  return (
    <div style={{ animation: 'fadeIn .45s ease', minWidth: 0 }}>
      <BackButton onBack={onBack} />
      <ProfileHero
        kind="Character" image={info.image?.large} name={info.name?.full} native={info.name?.native}
        alt={(info.name?.alternative || []).filter(Boolean)} altSpoiler={(info.name?.alternativeSpoiler || []).filter(Boolean)}
        favourites={info.favourites} isCompact={isCompact}
      >
        {facts.length > 0 && (
          <div style={{ display: 'grid', gridTemplateColumns: `repeat(auto-fill, minmax(${isCompact ? 130 : 150}px, 1fr))`, gap: 10, width: '100%', textAlign: 'left' }}>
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
        <SectionHead title="Manga appearances" rune="ᚦ" count={shown.length} isCompact={isCompact} />
        {shown.length === 0 && !data.hasNext ? (
          <div style={{ fontFamily: FONT.story, fontStyle: 'italic', fontSize: 18, color: C.textMuted, padding: '20px 0' }}>
            {data.edges.length
              ? 'Their manga appearances are hidden: 18+ titles are off, or they have no cover yet.'
              : 'No manga appearances on AniList — this character may only appear in anime.'}
          </div>
        ) : (
          <div style={{ display: 'grid', gridTemplateColumns: `repeat(auto-fill, minmax(${isCompact ? 104 : 150}px, 1fr))`, gap: isCompact ? '18px 10px' : '26px 16px' }}>
            {shown.map(m => (
              <CoverCard key={m.id} item={m} isCompact={isCompact}
                sub={<span style={{ color: ROLE_COLOR[roleOf.get(m.id)] || C.textDim }}>{ROLE_LABEL[roleOf.get(m.id)] || 'Appears'}{m.startDate?.year ? ` · ${m.startDate.year}` : ''}</span>}
                label={ROLE_LABEL[roleOf.get(m.id)] ? `${ROLE_LABEL[roleOf.get(m.id)]} role` : undefined}
              />
            ))}
            {data.status === 'more' && Array.from({ length: 6 }, (_, i) => <SkeletonCard key={`s${i}`} />)}
          </div>
        )}
        {data.status === 'moreError' && (
          <ErrorNotice compact message="Couldn't load more appearances." onRetry={data.more} style={{ marginTop: 20 }} />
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
