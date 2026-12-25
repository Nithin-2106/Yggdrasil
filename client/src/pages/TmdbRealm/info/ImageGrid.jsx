// Backdrops and posters as a tile grid, opening a full-size viewer
import { useState, useEffect, useCallback, useRef } from 'react'
import { clickable } from '../../../components/dashboard/dashKit'
import { useDialog } from '../useDialog'
import { IMG_BASE } from '../entryShared'
import { useRealm } from '../realmContext'
import { FONT } from '../fonts'
import { fade } from '../../../utils/display'

// ── Lightbox ──────────────────────────────────────────────────────────────────
function LightboxChevron({ dir }) {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={dir < 0 ? 'M15 5l-7 7 7 7' : 'M9 5l7 7-7 7'} />
    </svg>
  )
}

// Full-size viewer over a list of images: previous/next buttons, Left/Right
// arrow keys and a horizontal swipe on touch screens, plus an "n / total"
// counter. Clicking the dark backdrop closes it.
// Big enough for the viewer without pulling the multi-megabyte originals:
// w1280 backdrops and w780 posters, originals only on very wide screens.
function viewerSize(isBack) {
  if (typeof window !== 'undefined' && window.innerWidth > 1600) return 'original'
  return isBack ? 'w1280' : 'w780'
}

function Lightbox({ images, index, onIndex, onClose, isBack }) {
  const { C } = useRealm()
  // Focus moves in on open and back to the tile on close; Escape closes;
  // the page behind doesn't scroll.
  const dialogRef = useDialog(onClose)
  const total = images.length
  const img = images[index]
  const many = total > 1
  const go = useCallback(step => onIndex(i => (i + step + total) % total), [onIndex, total])
  const swipe = useRef(null)

  useEffect(() => {
    if (!many) return
    const onKey = e => {
      if (e.key === 'ArrowLeft')  { e.preventDefault(); go(-1) }
      if (e.key === 'ArrowRight') { e.preventDefault(); go(1) }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [many, go])

  const onTouchStart = e => {
    const t = e.touches[0]
    swipe.current = e.touches.length === 1 ? { x: t.clientX, y: t.clientY } : null
  }
  const onTouchEnd = e => {
    const start = swipe.current
    swipe.current = null
    if (!start || !many) return
    const t = e.changedTouches[0]
    const dx = t.clientX - start.x, dy = t.clientY - start.y
    if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.5) go(dx < 0 ? 1 : -1)
  }

  const navBtn = side => ({
    position: 'absolute', top: '50%', [side]: 'max(12px, env(safe-area-inset-' + side + ', 0px))', transform: 'translateY(-50%)',
    width: 44, height: 44, borderRadius: '50%', display: 'grid', placeItems: 'center', padding: 0,
    background: `rgba(${C.rgb.glass},0.82)`, border: `1px solid ${C.borderGold}`, color: C.gold,
    cursor: 'pointer', boxShadow: '0 6px 20px rgba(0,0,0,0.6)', zIndex: 2,
  })

  return (
    <div
      ref={dialogRef} tabIndex={-1}
      role="dialog" aria-modal="true" aria-label={many ? `Image ${index + 1} of ${total}` : 'Image preview'}
      onClick={onClose}
      onTouchStart={onTouchStart}
      onTouchEnd={onTouchEnd}
      style={{ outline: 'none', position: 'fixed', inset: 0, zIndex: 999, background: `rgba(${C.rgb.deep},0.96)`, display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'zoom-out', padding: 16, animation: 'fadeIn .25s ease' }}
    >
      <button
        type="button" onClick={onClose} aria-label="Close image"
        style={{ position: 'absolute', top: 'calc(16px + env(safe-area-inset-top, 0px))', right: 16, width: 44, height: 44, borderRadius: '50%', background: 'rgba(255,255,255,0.06)', border: `1px solid ${C.borderGold}`, color: C.text, fontSize: 22, cursor: 'pointer', lineHeight: 1, zIndex: 2 }}
      >×</button>
      {many && (
        <div aria-live="polite" style={{
          position: 'absolute', top: 'calc(26px + env(safe-area-inset-top, 0px))', left: '50%', transform: 'translateX(-50%)',
          fontFamily: FONT.display, fontSize: 12, fontWeight: 600, letterSpacing: 'min(0.2em, var(--ls-max))', color: C.gold,
          padding: '4px 12px', borderRadius: 999, background: C.veil, border: `1px solid ${C.borderGold}`, whiteSpace: 'nowrap',
        }}>{index + 1} / {total}</div>
      )}
      {many && (
        <button type="button" aria-label="Previous image" onClick={e => { e.stopPropagation(); go(-1) }} style={navBtn('left')}>
          <LightboxChevron dir={-1} />
        </button>
      )}
      {img && (
        <img
          key={img.file_path}
          src={`${IMG_BASE}/${viewerSize(isBack)}${img.file_path}`} alt=""
          style={{ maxWidth: '100%', maxHeight: '86vh', objectFit: 'contain', borderRadius: 12, border: `1px solid ${C.borderGold}`, boxShadow: '0 30px 90px rgba(0,0,0,0.8)' }}
        />
      )}
      {many && (
        <button type="button" aria-label="Next image" onClick={e => { e.stopPropagation(); go(1) }} style={navBtn('right')}>
          <LightboxChevron dir={1} />
        </button>
      )}
    </div>
  )
}

// ── Image grid ────────────────────────────────────────────────────────────────
function ImageTile({ img, isBack, index, onOpen }) {
  const { C, Filigree } = useRealm()
  const [hov, setHov] = useState(false)
  return (
    <div
      {...clickable(() => onOpen(index), true, 'button')}
      aria-label={`Open ${isBack ? 'backdrop' : 'poster'} ${index + 1}`}
      onMouseEnter={() => setHov(true)} onMouseLeave={() => setHov(false)}
      style={{ aspectRatio: isBack ? '16 / 9' : '2 / 3', overflow: 'hidden', position: 'relative', cursor: 'zoom-in', borderRadius: 10, background: C.surface, border: `1px solid ${hov ? C.primary + '77' : 'rgba(255,255,255,0.06)'}`, transition: 'border-color .25s', boxShadow: '0 6px 16px rgba(0,0,0,0.35)' }}
    >
      <img
        src={`${IMG_BASE}/${isBack ? 'w300' : 'w154'}${img.file_path}`} alt="" loading="lazy"
        style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block', transform: hov ? 'scale(1.05)' : 'scale(1)', transition: 'transform .5s cubic-bezier(.16,1,.3,1)' }}
      />
      <div style={fade(hov, '.25s')}><Filigree color={C.primary} size={8} opacity={0.9} /></div>
    </div>
  )
}

export default function ImageGrid({ images, type = 'backdrop', isCompact }) {
  const { C } = useRealm()
  const [lightbox, setLightbox] = useState(null)
  const [showAll, setShowAll]   = useState(false)
  const isBack  = type === 'backdrop'
  const visible = showAll ? images : images.slice(0, 6)
  const minCol  = isBack ? (isCompact ? 140 : 200) : (isCompact ? 90 : 110)
  const closeLightbox = useCallback(() => setLightbox(null), [])
  // The viewer steps through every image of this kind, not only the shown ones
  const stepLightbox = useCallback(update => setLightbox(i => (i == null ? i : update(i))), [])

  return (
    <div>
      <div style={{ display: 'grid', gridTemplateColumns: `repeat(auto-fill, minmax(${minCol}px, 1fr))`, gap: 10 }}>
        {visible.map((img, i) => (
          <ImageTile key={img.file_path || i} img={img} isBack={isBack} index={i} onOpen={setLightbox} />
        ))}
      </div>
      {images.length > 6 && (
        <button
          type="button"
          onClick={() => setShowAll(s => !s)}
          aria-expanded={showAll}
          style={{ marginTop: 16, fontFamily: FONT.display, fontSize: 'max(11px, var(--fs-min))', fontWeight: 600, letterSpacing: 'min(0.2em, var(--ls-max))', color: C.primary, background: C.primarySoft, border: `1px solid ${C.primary}44`, borderRadius: 999, padding: '0 22px', minHeight: 44, cursor: 'pointer', transition: 'border-color .2s' }}
          onMouseEnter={e => { e.currentTarget.style.borderColor = C.primary }}
          onMouseLeave={e => { e.currentTarget.style.borderColor = C.primary + '44' }}
        >{showAll ? '▲ Show Less' : `▼ Show All ${images.length}`}</button>
      )}
      {lightbox != null && images[lightbox] && (
        <Lightbox images={images} index={lightbox} onIndex={stepLightbox} onClose={closeLightbox} isBack={isBack} />
      )}
    </div>
  )
}
