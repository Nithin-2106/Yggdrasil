// Helpers behind RichText.jsx: AniList description text cleaned up, links
// to AniList pages turned into Valhalla routes, spoilers split out.
import { infoPath } from './links'

/** Tags removed and entities decoded (DOMParser never runs scripts). */
export function toPlain(raw) {
  const withBreaks = String(raw || '')
    .replace(/\b(?:img\d*%?|youtube|webm)\s*\([^)]*\)/gi, '') // embeds
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/p>\s*<p>/gi, '\n\n')
  const text = typeof DOMParser !== 'undefined'
    ? new DOMParser().parseFromString(withBreaks, 'text/html').body.textContent || ''
    : withBreaks.replace(/<[^>]+>/g, '')
  return text
    .replace(/~~~/g, '')               // centring marks
    .replace(/^#{1,6}\s*/gm, '')        // headings
    .replace(/^\s*[-*_]{3,}\s*$/gm, '') // horizontal rules
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
}

/** In-app route for an AniList URL, or null. */
export function anilistRoute(url) {
  const m = /^https?:\/\/(?:www\.)?anilist\.co\/(character|staff|manga|anime)\/(\d+)/i.exec(String(url || '').trim())
  if (!m) return null
  const id = m[2]
  switch (m[1].toLowerCase()) {
    case 'character': return `/valhalla?page=Character&id=${id}`
    case 'staff':     return `/valhalla?page=Person&id=${id}`
    case 'manga':     return infoPath(id)
    case 'anime':     return `/alfheim?page=Info&id=${id}`
    default:          return null
  }
}

/** Splits text into plain and ~!spoiler!~ parts. */
export function segments(text) {
  const out = []
  const re = /~!([\s\S]*?)!~/g
  let last = 0
  let m
  while ((m = re.exec(text))) {
    if (m.index > last) out.push({ spoiler: false, text: text.slice(last, m.index) })
    out.push({ spoiler: true, text: m[1].trim() })
    last = m.index + m[0].length
  }
  if (last < text.length) out.push({ spoiler: false, text: text.slice(last) })
  return out
}

/** True when the description has anything left to show. */
export function hasDescription(raw) {
  return !!toPlain(raw)
}

