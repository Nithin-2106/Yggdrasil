// Plain formatting the Info pages share (no React here)
import { anilistPosterProps } from '../../utils/display'

/** The knotwork line under a heading, in a realm's gold */
export const knot = gold => `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' width='24' height='10' viewBox='0 0 24 10'><path d='M0 5c6 0 6-4 12-4s6 4 12 4M0 5c6 0 6 4 12 4s6-4 12-4' fill='none' stroke='${gold}'/></svg>`)}")`

/** "16 episodes", "1 episode"; nothing for none */
export const howMany = (n, one) => n > 0 && `${n.toLocaleString()} ${one}${n === 1 ? '' : 's'}`

/** How many recommend a title, on its cover: { corner, label } */
export const votes = (n, who) => ({ corner: `+${n.toLocaleString()}`, label: n === 1 ? `1 ${who} recommends this` : `${n.toLocaleString()} ${who}s recommend this` })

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
  return (doc.body.textContent || '').replace(/\s*\n\s*\n\s*/g, '\n\n').trim()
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
/** Related titles as the page takes them (Tiles in Lists.jsx) */
export const relatedTitles = data => (data.relations?.edges || []).filter(e => e?.node).map((e, i) => ({
  key: `${e.node.id}-${i}`, to: relationTo(e.node), cover: anilistPosterProps(e.node.coverImage, '150px'), title: e.node.title?.english || e.node.title?.romaji || 'Untitled',
  sub: [words(e.relationType), FORMAT_WORDS[e.node.format] || words(e.node.format), e.node.type === 'MANGA' && e.node.format !== 'MANGA' ? 'manga' : e.node.type === 'ANIME' ? 'anime' : ''].filter(Boolean).join(' · '),
}))

/**
 * Where a title can be seen, one row for each service: { key, name, logo, how,
 * url, official }. A service found twice ("Stream" and "Buy") is one row, and
 * one the title links to itself opens the title there.
 */
export function serviceRows(groups, tmdbLink, links) {
  const rows = new Map()
  const nameKey = name => name.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '')
  for (const g of groups) for (const p of g.items) {
    const key = nameKey(p.name), row = rows.get(key)
    if (row) row.how += `, ${g.label.toLowerCase()}`
    else rows.set(key, { key, name: p.name, logo: p.logo, how: g.label, url: tmdbLink || null, official: false })
  }
  for (const l of links) {
    const key = nameKey(l.name), row = rows.get(key)
    if (row) Object.assign(row, { url: l.url, official: true })
    else rows.set(key, { key, name: l.name, logo: '', how: 'Official site', url: l.url, official: true })
  }
  // The ones that open the title itself first
  return [...rows.values()].sort((a, b) => b.official - a.official)
}
