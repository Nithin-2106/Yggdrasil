// client/src/pages/Valhalla/entry/EntryCover.jsx
// The form's left column: title, year, the cover and a custom cover URL.
import { C, FONT } from '../theme'
import { Filigree, ShieldEmblem } from '../ornaments'

const placeholder = (size = 30) => (
  <div style={{ width: '100%', height: '100%', display: 'grid', placeItems: 'center', background: `radial-gradient(circle at 50% 40%, ${C.surfaceHover}, ${C.bg})` }}>
    <ShieldEmblem size={size} color={C.textDim} strokeWidth={1.2} />
  </div>
)

export default function EntryCover({ title, year, coverSrc, coverTyped, setCoverBroken, coverOverride, setCover, fid, lbl, runeMark, inputStyle, focusProps, isCompact }) {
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
      </div>
    </div>
  )
}
