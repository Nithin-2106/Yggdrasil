// A title's photos and posters, each opening full size
import { useCallback, useEffect, useRef, useState } from 'react'
import { useFeatureDialog } from '../useFeatureDialog'
import { Card, SeeAll } from './Carving'
import { Overlay, Arrow } from './Overlay'

/**
 * Full size over the page: the arrow keys, a swipe or the buttons step
 * through them. images: [{ thumb, large }]
 */
function Viewer({ images, at, onAt, onClose }) {
  const total = images.length
  const ref = useFeatureDialog(true, onClose)
  const go = useCallback(step => onAt(i => (i + step + total) % total), [onAt, total])
  const swipe = useRef(null)
  useEffect(() => {
    const onKey = e => {
      const step = { ArrowLeft: -1, ArrowRight: 1 }[e.key]
      if (step) { e.preventDefault(); go(step) }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [go])
  const onTouchStart = e => { swipe.current = e.touches.length === 1 ? { x: e.touches[0].clientX, y: e.touches[0].clientY } : null }
  const onTouchEnd = e => {
    const from = swipe.current, t = e.changedTouches[0]
    swipe.current = null
    if (!from) return
    const dx = t.clientX - from.x, dy = t.clientY - from.y
    if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.5) go(dx < 0 ? 1 : -1)
  }
  return (
    <Overlay ref={ref} label={`Photo ${at + 1} of ${total}`} title={<span aria-live="polite">{at + 1} of {total}</span>} onClose={onClose} onTouchStart={onTouchStart} onTouchEnd={onTouchEnd}>
      <img key={images[at].large} src={images[at].large} alt="" />
      {total > 1 && <><button type="button" className="ip-round is-prev" aria-label="Previous photo" onClick={() => go(-1)}><Arrow dir={-1} /></button><button type="button" className="ip-round is-nextone" aria-label="Next photo" onClick={() => go(1)}><Arrow /></button></>}
    </Overlay>
  )
}

/** groups: [{ title, rune, poster: they are upright, images }] */
export default function Photos({ look, groups, full, onAll }) {
  const [open, setOpen] = useState(null) // { group, at }
  const close = useCallback(() => setOpen(null), [])
  const setAt = useCallback(fn => setOpen(o => o && { ...o, at: fn(o.at) }), [])
  const total = groups.reduce((n, g) => n + g.images.length, 0)
  return (
    <>
      {(full ? groups : groups.slice(0, 1)).map(g => {
        const shown = full ? g.images : g.images.slice(0, g.poster ? 6 : 4)
        return (
          <Card key={g.title} look={look} title={full ? g.title : 'Photos'} rune={g.rune} aside={full && g.images.length} end={!full && total > shown.length && <SeeAll what="Photos" count={total} onClick={onAll} />}>
            <ul className={`ip-pics${g.poster ? ' is-poster' : ''}`}>
              {shown.map((img, i) => <li key={img.thumb}><button type="button" aria-label={`Open ${g.poster ? 'poster' : 'photo'} ${i + 1}`} onClick={() => setOpen({ group: g, at: i })}><img src={img.thumb} alt="" loading="lazy" decoding="async" /></button></li>)}
            </ul>
          </Card>
        )
      })}
      {open && <Viewer images={open.group.images} at={open.at} onAt={setAt} onClose={close} />}
    </>
  )
}
