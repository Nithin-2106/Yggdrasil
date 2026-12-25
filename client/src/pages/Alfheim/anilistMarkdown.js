// AniList character/staff descriptions are a markdown dialect: __bold__,
// _italic_, [links](url), ~!spoilers!~, ~~~centred~~~ blocks, img(…) and
// stray HTML. This turns one into plain tokens that React renders as text
// (never as HTML), so nothing in a description can run or inject markup.
//
// Token shapes:
//   { t: 'text', v }           plain text (newlines kept)
//   { t: 'b' | 'i', c: [...] } bold / italic
//   { t: 'link', to, c: [...] } an AniList link turned into an in-app path
//                                (to is null for any other site: shown as text)
//   { t: 'spoiler', c: [...] } hidden until the reader asks

const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: '’', nbsp: ' ', '#039': '’', '#39': '’', mdash: '—', ndash: '–', hellip: '…' }

function decode(s) {
  return s
    .replace(/&(#x?[0-9a-f]+|[a-z]+);/gi, (m, code) => {
      const k = code.toLowerCase()
      if (ENTITIES[k] != null) return ENTITIES[k]
      if (k.startsWith('#x')) { const n = parseInt(k.slice(2), 16); return Number.isFinite(n) && n > 0 && n < 0x110000 ? String.fromCodePoint(n) : '' }
      if (k.startsWith('#')) { const n = parseInt(k.slice(1), 10); return Number.isFinite(n) && n > 0 && n < 0x110000 ? String.fromCodePoint(n) : '' }
      return m
    })
}

/** The text with media embeds, HTML tags and layout marks removed. */
export function tidyDescription(raw) {
  if (!raw) return ''
  let s = String(raw).replace(/\r\n?/g, '\n')
  s = s.replace(/<br\s*\/?>/gi, '\n')
  // img220(url), img(url), youtube(id), webm(url)
  s = s.replace(/\b(?:img\d*%?|youtube|webm)\s*\([^)]*\)/gi, '')
  s = s.replace(/<\/?[a-z][^>]*>/gi, '')
  s = s.replace(/~~~/g, '')
  s = decode(s)
  s = s.replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n')
  return s.trim()
}

const ANILIST_PATH = /^https?:\/\/(?:www\.)?anilist\.co\/(anime|manga|character|staff)\/(\d+)/i

/** An AniList URL as a path inside this app, else null. */
export function internalPath(url) {
  const m = ANILIST_PATH.exec(String(url || '').trim())
  if (!m) return null
  const [, kind, id] = m
  switch (kind.toLowerCase()) {
    case 'anime': return `/alfheim?page=Info&id=${id}`
    case 'manga': return `/valhalla?page=Info&id=${id}`
    case 'character': return `/alfheim?page=Character&id=${id}`
    case 'staff': return `/alfheim?page=Person&id=${id}`
    default: return null
  }
}

const INLINE = [
  { t: 'link', re: /\[([^\]\n]+)\]\(([^)\s]+)\)/ },
  { t: 'b', re: /__(?=\S)([\s\S]*?\S)__/ },
  { t: 'b', re: /\*\*(?=\S)([\s\S]*?\S)\*\*/ },
  { t: 'i', pre: true, re: /(^|[^\w_])_(?=\S)([^_\n]*?\S)_(?![\w_])/ },
  { t: 'i', pre: true, re: /(^|[^\w*])\*(?=\S)([^*\n]*?\S)\*(?![\w*])/ },
]

function inline(s, depth = 0) {
  const out = []
  let rest = s
  while (rest) {
    let best = null
    if (depth < 4) {
      for (const p of INLINE) {
        const m = p.re.exec(rest)
        const at = m ? m.index + (p.pre ? m[1].length : 0) : -1
        if (m && (!best || at < best.at)) best = { p, m, at }
      }
    }
    if (!best) { out.push({ t: 'text', v: rest }); break }
    const { p, m } = best
    // Patterns with a lead-in group (no lookbehind: older Safari lacks it)
    const start = m.index + (p.pre ? m[1].length : 0)
    const inner = p.pre ? m[2] : m[1]
    if (start > 0) out.push({ t: 'text', v: rest.slice(0, start) })
    if (p.t === 'link') out.push({ t: 'link', to: internalPath(m[2]), c: inline(m[1], depth + 1) })
    else out.push({ t: p.t, c: inline(inner, depth + 1) })
    rest = rest.slice(m.index + m[0].length)
  }
  return out
}

/** Tokens for a piece of text, spoilers first, then inline marks. */
function tokenize(text) {
  const out = []
  const re = /~!([\s\S]*?)!~/g
  let last = 0
  let m
  while ((m = re.exec(text))) {
    if (m.index > last) out.push(...inline(text.slice(last, m.index)))
    const inner = m[1].trim()
    if (inner) out.push({ t: 'spoiler', c: inline(inner) })
    last = m.index + m[0].length
  }
  if (last < text.length) out.push(...inline(text.slice(last)))
  // A spoiler AniList left unclosed would otherwise show its "~!" marks
  return out.map(tok => (tok.t === 'text' ? { ...tok, v: tok.v.replace(/~!|!~/g, '') } : tok))
}

// (the colon tells a fact from an opening line that starts with a bold name)
const FACT = /^\s*__([^_\n]{1,40}?)\s*(?::\s*__|__\s*:)\s*(.+?)\s*$/

/**
 * Splits a description into the "__Height:__ 176cm" facts AniList puts at
 * its top and the text after them: { facts: [{ label, value: tokens }], body: tokens }.
 */
export function parseDescription(raw) {
  const s = tidyDescription(raw)
  if (!s) return { facts: [], body: [] }
  const lines = s.split('\n')
  const facts = []
  let i = 0
  for (; i < lines.length; i++) {
    const line = lines[i]
    if (!line.trim()) continue
    const m = FACT.exec(line)
    if (!m) break
    facts.push({ label: m[1].trim(), value: tokenize(m[2]) })
  }
  const body = lines.slice(i).join('\n').trim()
  return { facts, body: tokenize(body) }
}
