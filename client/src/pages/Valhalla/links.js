import { anilistPosterProps } from '../../utils/display'

// Small helpers shared by Valhalla's cards and lists: real link targets for
// Info pages and right-sized AniList covers.

/** The Info page of an AniList title, as a router path (for <Link to>). */
export function infoPath(id) {
  return `/valhalla?page=Info&id=${encodeURIComponent(id)}`
}

// AniList's CDN keeps each cover size in its own folder:
// extraLarge → cover/large, large → cover/medium.
/**
 * A stored cover URL (usually the extraLarge one) swapped for a smaller
 * size (~230px wide) from AniList's CDN. Other URLs are returned unchanged.
 */
function smallerCoverUrl(url) {
  if (!url || !/anilistcdn\/media\/(manga|anime)\/cover\/large\//.test(url)) return url || ''
  return url.replace('/cover/large/', '/cover/medium/')
}

/** Cover for posters and rails: `large` (~230px wide), never extraLarge. */
export function cardCover(item) {
  const c = item?.coverImage || {}
  return c.large || c.medium || smallerCoverUrl(c.extraLarge)
}

/** A top-level Valhalla page (Dashboard, Archive, My List …) as a router path. */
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
