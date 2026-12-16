// Small helpers shared by Valhalla's cards and lists: real link targets for
// Info pages, safe outbound URLs, right-sized AniList covers and the
// forgiving text match used by My List's filter.

/** The Info page of an AniList title, as a router path (for <Link to>). */
export function infoPath(id) {
  return `/valhalla?page=Info&id=${encodeURIComponent(id)}`
}

/**
 * A saved platform URL as a safe href, or null. Only http(s) is allowed
 * (no javascript:, data: …); a bare "mangadex.org/…" gets https:// added.
 */
export function safeHttpUrl(raw) {
  const text = String(raw || '').trim()
  if (!text) return null
  const withScheme = /^[a-z][a-z0-9+.-]*:/i.test(text) ? text : `https://${text}`
  try {
    const url = new URL(withScheme)
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return null
    if (!url.hostname.includes('.')) return null
    return url.href
  } catch {
    return null
  }
}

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
