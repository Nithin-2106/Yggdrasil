import { useState, useEffect, useMemo } from 'react'
import { SectionHeader, HorizontalScroll, RailSkeleton, SeeAllLink } from '../../../components/dashboard/DashUI'
import { sectionGap, lastTouched } from '../../../components/dashboard/dashKit'
import { anilistFetch } from '../../../utils/anilistClient'
import { withCache, Uncached } from '../../../utils/apiCache'
import { cardCover } from '../links'
import { readAdultPref } from '../adultPref'
import MangaCard from './MangaCard'
import { RailError } from './Rails'

// ── 6b. BECAUSE YOU LIKED ─────────────────────────────────────────────────────
// AniList's best-rated recommendations for the reader's three highest-rated
// titles (7 or more), in one request, minus anything already in the list.
// Kept for the tab for an hour (never in localStorage: it reveals the list).
const RECS_TTL   = 60 * 60 * 1000
const RECS_SHOWN = 12
const REC_FIELDS = `
  id
  title { english romaji native }
  coverImage { medium large extraLarge }
  format
  status
  countryOfOrigin
  averageScore
  chapters
  genres
  startDate { year }
  isAdult
`

function fetchBecauseYouLiked(ids) {
  return withCache(`anilist:manga:recs:${ids.join(',')}`, RECS_TTL, async () => {
    const q = `
      query ($ids: [Int]) {
        Page(perPage: ${ids.length}) {
          media(id_in: $ids, type: MANGA) {
            id
            recommendations(sort: RATING_DESC, perPage: 15) {
              nodes { rating mediaRecommendation { ${REC_FIELDS} } }
            }
          }
        }
      }
    `
    const data = await anilistFetch(q, { ids })
    if (!data) throw new Uncached(null)
    return data.Page?.media || []
  })
}

function topRatedSources(manga) {
  return manga
    .filter(m => Number(m.rating) >= 7 && Number(m.anilistId) > 0)
    .sort((a, b) => (b.rating - a.rating) || (lastTouched(b) - lastTouched(a)))
    .slice(0, 3)
}

export default function BecauseYouLikedSection({ manga, isCompact }) {
  const sources = useMemo(() => topRatedSources(manga), [manga])
  const idKey = sources.map(m => Number(m.anilistId)).join(',')
  const [state, setState] = useState({ key: null, data: null, failed: false })
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    if (!idKey) return
    let cancelled = false
    fetchBecauseYouLiked(idKey.split(',').map(Number))
      .catch(() => null)
      .then(data => { if (!cancelled) setState({ key: idKey, data, failed: !data }) })
    return () => { cancelled = true }
  }, [idKey, attempt])

  // Round-robin across the three sources, best-rated first, skipping
  // titles already in the list, repeats, novels and (unless the reader
  // opted in) adult titles
  const picks = useMemo(() => {
    if (state.key !== idKey || !state.data) return []
    const inList = new Set(manga.map(m => Number(m.anilistId)).filter(Boolean))
    const showAdult = readAdultPref()
    const nameOf = new Map(sources.map(m => [Number(m.anilistId), m.title]))
    const lanes = sources.map(m => Number(m.anilistId)).map(id => {
      const media = state.data.find(d => d.id === id)
      return (media?.recommendations?.nodes || [])
        .filter(n => n.mediaRecommendation && (n.rating ?? 0) > 0)
        .map(n => ({ item: n.mediaRecommendation, because: nameOf.get(id) }))
    })
    const seen = new Set()
    const out = []
    for (let round = 0; out.length < RECS_SHOWN && lanes.some(l => l.length > round); round++) {
      for (const lane of lanes) {
        const rec = lane[round]
        if (!rec || out.length >= RECS_SHOWN) continue
        const it = rec.item
        if (seen.has(it.id) || inList.has(it.id) || it.format === 'NOVEL' || (it.isAdult && !showAdult) || !cardCover(it)) continue
        seen.add(it.id)
        out.push(rec)
      }
    }
    return out
  }, [state, idKey, manga, sources])

  if (!sources.length) return null
  const loading = state.key !== idKey
  if (!loading && !state.failed && !picks.length) return null

  return (
    <section className="val-section" style={sectionGap(isCompact)}>
      <SectionHeader title="Because You Liked…" rune="ᚷ" count={picks.length} isCompact={isCompact} right={<SeeAllLink to="/for-you" label="See all recommendations for you" />} />
      {loading ? <RailSkeleton isCompact={isCompact} /> : state.failed ? (
        <RailError onRetry={() => { setState(s => ({ ...s, key: null })); setAttempt(a => a + 1) }} />
      ) : (
        <HorizontalScroll memoryKey="because" isCompact={isCompact} gap={isCompact ? '10px' : '16px'}>
          {picks.map(({ item, because }) => <MangaCard key={item.id} item={item} because={because} isCompact={isCompact} />)}
        </HorizontalScroll>
      )}
    </section>
  )
}
