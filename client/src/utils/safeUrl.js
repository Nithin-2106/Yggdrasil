/**
 * A typed URL as a safe http(s) address, or null. Only http(s) is allowed
 * (no javascript:, data: …); a bare "example.com/x.jpg" gets https:// added.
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

/** A typed cover link: the site only shows pictures over https. */
export const safeCoverUrl = raw => safeHttpUrl(raw)?.replace(/^http:/, 'https:') ?? null
