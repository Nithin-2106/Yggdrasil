// Plain formatting the Info pages share (no React here)

/** A saved date ("2026-12-04T00:00:00Z") as "04 Dec 2026". They are stored as
    midnight UTC, so they are written in UTC and don't slip a day. */
export function formatDate(iso) {
  if (!iso) return null
  return new Date(iso).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'UTC' })
}

/** AniList's { year, month, day }, any of which may be missing */
export function anilistDateToString(dateObj) {
  if (!dateObj?.year) return null
  const { year, month, day } = dateObj
  if (!month) return String(year)
  return new Date(year, month - 1, day || 1)
    .toLocaleDateString('en-GB', { day: day ? '2-digit' : undefined, month: 'short', year: 'numeric' })
}

/** AniList descriptions are HTML: keep line breaks, drop tags, decode entities */
export function cleanDescription(html) {
  if (!html) return ''
  const doc = new DOMParser().parseFromString(html.replace(/<br\s*\/?>/gi, '\n'), 'text/html')
  return (doc.body.textContent || '').replace(/\n{3,}/g, '\n\n').trim()
}

/** Main characters first, then supporting, then background; at most 24 */
export function orderCharacters(data) {
  const order = { MAIN: 0, SUPPORTING: 1, BACKGROUND: 2 }
  return [...(data.characters?.edges || [])].sort((a, b) => (order[a.role] ?? 2) - (order[b.role] ?? 2)).slice(0, 24)
}

/** AniList's tags as the page takes them, highest-ranked first */
export const anilistTags = data => [...(data.tags || [])].sort((a, b) => (b.rank || 0) - (a.rank || 0)).map(t => ({ name: t.name, spoiler: !!t.isMediaSpoiler }))

/** Where a related title opens: anime in Alfheim, manga in Valhalla */
export function relationTo(rel) {
  if (!rel?.id) return null
  const realm = { ANIME: 'alfheim', MANGA: 'valhalla' }[rel.type]
  return realm ? `/${realm}?page=Info&id=${encodeURIComponent(rel.id)}` : null
}

const words = s => (s || '').replace(/_/g, ' ').toLowerCase()
const FORMAT_WORDS = { TV: 'TV', OVA: 'OVA', ONA: 'ONA', TV_SHORT: 'TV short', ONE_SHOT: 'One shot' }
/** Related titles as the page takes them: { key, to, cover, title, badge, meta } */
export const relatedTitles = data => (data.relations?.edges || []).filter(e => e?.node).map((e, i) => ({
  key: `${e.node.id}-${i}`, to: relationTo(e.node), cover: e.node.coverImage, title: e.node.title?.english || e.node.title?.romaji || 'Untitled',
  badge: words(e.relationType),
  meta: [FORMAT_WORDS[e.node.format] || words(e.node.format), e.node.type === 'MANGA' && e.node.format !== 'MANGA' ? 'manga' : e.node.type === 'ANIME' ? 'anime' : ''].filter(Boolean).join(' · '),
}))

/** How far along: { text: "5/16", pct } with a known total, "5 / ?" without; null for nothing */
export function progressOf(counter) {
  const current = Number(counter?.current) || 0, total = Number(counter?.total) || 0
  if (total > 0) return { text: `${current}/${total}`, pct: Math.min(100, (current / total) * 100) }
  return current > 0 ? { text: `${current} / ?`, pct: null } : null
}
