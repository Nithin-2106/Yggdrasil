import { useState } from 'react'
import { playableVideos } from './infoData'
import { useRealm } from '../realmContext'
import { FONT } from '../fonts'

export default function TrailerSection({ videos, isCompact }) {
  const { C } = useRealm()
  const trailers = playableVideos(videos)
  const [activeKey, setActiveKey] = useState(trailers[0]?.key ?? null)
  const [playing, setPlaying]     = useState(false)
  if (!trailers.length) return <div style={{ color: C.textDim, fontSize: 13 }}>No trailers available</div>

  const featured = trailers.find(v => v.key === activeKey) || trailers[0]
  const thumb = `https://img.youtube.com/vi/${featured.key}/hqdefault.jpg`

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div style={{ width: isCompact ? '100%' : 640, maxWidth: '100%', aspectRatio: '16 / 9', borderRadius: 16, overflow: 'hidden', position: 'relative', border: `1px solid ${C.borderGold}`, boxShadow: '0 18px 44px rgba(0,0,0,0.55)', background: C.bg }}>
        {!playing ? (
          <button type="button" onClick={() => setPlaying(true)} aria-label={`Play trailer: ${featured.name}`} style={{ position: 'absolute', inset: 0, padding: 0, border: 'none', cursor: 'pointer', background: C.bg }}>
            <img src={thumb} alt="" loading="lazy" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
            <span style={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', background: `radial-gradient(circle, rgba(${C.rgb.deep},0.2), rgba(${C.rgb.deep},0.65))` }}>
              <span style={{ width: 62, height: 62, borderRadius: '50%', display: 'grid', placeItems: 'center', background: `linear-gradient(135deg, ${C.gold}, ${C.goldEnd})`, boxShadow: `0 0 0 8px ${C.gold}22, 0 0 30px ${C.gold}66` }}>
                <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.5v13l11-6.5z" fill={C.bg} /></svg>
              </span>
            </span>
            <span style={{ position: 'absolute', left: 14, right: 14, bottom: 12, textAlign: 'left', fontSize: 12, color: C.text, fontFamily: FONT.display, letterSpacing: '0.06em', textShadow: '0 1px 8px rgba(0,0,0,0.8)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {featured.name}
            </span>
          </button>
        ) : (
          <iframe
            key={featured.key}
            src={`https://www.youtube.com/embed/${featured.key}?autoplay=1`}
            style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', border: 'none' }}
            allow="autoplay; encrypted-media" allowFullScreen title={featured.name || 'Trailer'}
          />
        )}
      </div>

      {/* Other trailers */}
      {trailers.length > 1 && (
        <div className="hide-scroll" style={{ display: 'flex', gap: 12, overflowX: 'auto', paddingBottom: 6, maxWidth: '100%' }}>
          {trailers.map(v => {
            const on = v.key === featured.key
            return (
              <button
                key={v.key} type="button" aria-pressed={on}
                onClick={() => { setActiveKey(v.key); setPlaying(true) }}
                style={{ flexShrink: 0, width: isCompact ? 150 : 190, padding: 0, background: 'none', border: 'none', cursor: 'pointer', textAlign: 'left' }}
              >
                <div style={{ position: 'relative', aspectRatio: '16 / 9', borderRadius: 10, overflow: 'hidden', border: `1px solid ${on ? C.gold : 'rgba(255,255,255,0.08)'}`, transition: 'border-color .2s', background: C.surface }}>
                  <img src={`https://img.youtube.com/vi/${v.key}/mqdefault.jpg`} alt="" loading="lazy" style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block', opacity: on ? 1 : 0.75, transition: 'opacity .2s' }} />
                  <span style={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center' }}>
                    <span style={{ width: 30, height: 30, borderRadius: '50%', display: 'grid', placeItems: 'center', background: on ? C.gold : `rgba(${C.rgb.deep},0.7)`, border: `1px solid ${C.gold}88` }}>
                      <svg width="12" height="12" viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.5v13l11-6.5z" fill={on ? C.bg : C.gold} /></svg>
                    </span>
                  </span>
                </div>
                <div style={{ marginTop: 6, fontSize: 11, color: on ? C.gold : C.textMuted, lineHeight: 1.3, overflow: 'hidden', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical' }}>{v.name}</div>
              </button>
            )
          })}
        </div>
      )}
    </div>
  )
}
