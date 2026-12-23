// client/src/pages/Midgard/entry/CoverColumn.jsx
// Left of the form: the title, the cover and the cover URL field
import { C, FONT } from '../theme'
import { Filigree, SerpentEmblem } from '../ornaments'

const placeholder = (size = 30) => (
  <div style={{ width: '100%', height: '100%', display: 'grid', placeItems: 'center', background: `radial-gradient(circle at 50% 40%, ${C.surfaceHover}, ${C.bg})` }}>
    <SerpentEmblem size={size} color={C.textDim} strokeWidth={1.2} />
  </div>
)

export default function CoverColumn({ entry, fid, isCompact, inputStyle, focusProps, lbl, runeMark }) {
  const { title, year, coverSrc, coverTyped, setCoverBroken, coverOverride, setCover, canRestorePoster, restoreTmdbPoster } = entry
  return (
    <div style={{ flexShrink: 0, display: 'flex', flexDirection: 'column', gap: 12, width: isCompact ? '100%' : 'auto', alignItems: isCompact ? 'center' : 'flex-start' }}>
      <div style={{ maxWidth: 170, textAlign: isCompact ? 'center' : 'left' }}>
        <div style={{ fontFamily: FONT.display, fontSize: 14, fontWeight: 700, color: C.text, letterSpacing: '0.04em', lineHeight: 1.4, overflowWrap: 'anywhere' }}>
          {title}
        </div>
        {year && <div style={{ fontSize: 11, color: C.gold, fontFamily: FONT.display, marginTop: 4, letterSpacing: '0.12em' }}>{year}</div>}
      </div>
      <div style={{ width: 170, height: 244, background: C.bg, borderRadius: 12, border: `1px solid ${C.borderGold}`, overflow: 'hidden', position: 'relative', flexShrink: 0, boxShadow: '0 14px 40px rgba(0,0,0,0.6)' }}>
        <Filigree color={C.gold} size={11} opacity={0.6} />
        {coverSrc
          ? <img src={coverSrc} alt="" onError={() => { if (coverTyped) setCoverBroken(true) }} onLoad={() => setCoverBroken(false)} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
          : placeholder(32)
        }
      </div>
      <div style={{ width: 170 }}>
        <label htmlFor={fid('cover')} style={lbl}>{runeMark('ᛈ')} Cover URL</label>
        <input
          id={fid('cover')}
          placeholder="Paste image URL…"
          value={coverOverride}
          onChange={(e) => { setCover(e.target.value); setCoverBroken(false) }}
          {...focusProps('cover')}
          style={{ ...inputStyle('cover'), fontSize: isCompact ? 16 : 12 }}
        />
        {canRestorePoster && (
          <button
            type="button"
            onClick={restoreTmdbPoster}
            style={{
              marginTop: 8, width: '100%', minHeight: 44, borderRadius: 999, cursor: 'pointer',
              display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 7,
              fontFamily: FONT.display, fontSize: 10, fontWeight: 600, letterSpacing: '0.14em', textTransform: 'uppercase',
              color: C.primary, background: C.primarySoft, border: `1px solid ${C.primary}55`,
            }}
          >
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M4 12a8 8 0 1 0 2.3-5.6M4 4v5h5" />
            </svg>
            Use TMDB poster
          </button>
        )}
      </div>
    </div>
  )
}
