import { anilistPosterProps } from '../../utils/display'

// Small helpers shared by Valhalla's cards and lists: real link targets for
// Info pages, safe outbound URLs, right-sized AniList covers and the
// forgiving text match used by My List's filter.

/** The Info page of an AniList title, as a router path (for <Link to>). */
export function infoPath(id) {
  return `/valhalla?page=Info&id=${encodeURIComponent(id)}`
}

/** A saved platform URL as a safe href, or null (http(s) only). */
export { safeHttpUrl } from '../../utils/safeUrl'

// AniList's CDN keeps each cover size in its own folder:
// extraLarge → cover/large, large → cover/medium, medium → cover/small.
const COVER_FOLDER = { large: 'medium', medium: 'small' }

/**
 * A stored cover URL (usually the extraLarge one) swapped for a smaller
 * size from AniList's CDN. Other URLs are returned unchanged.
 */
export function smallerCoverUrl(url, size = 'large') {
  if (!url || !/anilistcdn\/media\/(manga|anime)\/cover\/large\//.test(url)) return url || ''
  return url.replace('/cover/large/', `/cover/${COVER_FOLDER[size] || 'medium'}/`)
}

/** Cover for posters and rails: `large` (~230px wide), never extraLarge. */
export function cardCover(item, size = 'large') {
  const c = item?.coverImage || {}
  if (size === 'medium') return c.medium || c.large || smallerCoverUrl(c.extraLarge, 'medium')
  return c.large || c.medium || smallerCoverUrl(c.extraLarge, 'large')
}

/** Lowercase, accents stripped, punctuation and extra spaces removed. */
export function foldText(text) {
  return String(text || '')
    .normalize('NFKD')
    .replace(/\p{M}+/gu, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()
}

/** A top-level Valhalla page (Dashboard, Browse, My List …) as a router path. */
export function pagePath(page) {
  return `/valhalla?page=${encodeURIComponent(page)}`
}

/**
 * <img> props for an AniList API item's poster: a srcset (small file on
 * ordinary screens, bigger on sharp ones) when the item carries more than
 * one cover size, else the usual `cardCover` file.
 */
export function apiPosterProps(item, sizes) {
  const p = anilistPosterProps(item?.coverImage, sizes)
  return p.srcSet ? p : { src: cardCover(item) }
}
