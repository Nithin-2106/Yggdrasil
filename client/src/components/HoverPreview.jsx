// Hover any title link, anywhere in the app, to see its gist: cover, score,
// length, genres and the start of the synopsis. Works on every page without
// the pages doing anything: it watches for links to an Info page (and
// elements marked `data-preview="anime:1"`). Only on devices with a real
// mouse; on touch screens a tap just opens the title as before.
import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useLocation } from 'react-router-dom'
import { fetchPreview, previewTarget } from '../utils/preview'
import { REALM_META, WORLD_THEME } from './featureTheme'
import './HoverPreview.css'

const OPEN_DELAY = 450
const CARD_W = 320
const GAP = 12

function placeCard(rect, height) {
  const vw = window.innerWidth
  const vh = window.innerHeight
  const clampTop = t => Math.min(Math.max(8, t), Math.max(8, vh - height - 8))
  // Beside the link (right, then left), or else below/above it
  if (rect.right + GAP + CARD_W <= vw - 8) return { left: rect.right + GAP, top: clampTop(rect.top) }
  if (rect.left - GAP - CARD_W >= 8) return { left: rect.left - GAP - CARD_W, top: clampTop(rect.top) }
  const left = Math.min(Math.max(8, rect.left), vw - CARD_W - 8)
  const below = rect.bottom + GAP
  return { left, top: below + height <= vh - 8 ? below : clampTop(rect.top - GAP - height) }
}

function airingIn(at) {
  const ms = at - Date.now()
  if (ms <= 0) return 'airing now'
  const h = Math.round(ms / 3600000)
  if (h < 24) return `in ${Math.max(1, h)}h`
  const d = Math.round(h / 24)
  return `in ${d} day${d === 1 ? '' : 's'}`
}

export default function HoverPreview() {
  const location = useLocation()
  const [card, setCard] = useState(null) // { target, rect, data, loading }
  const [pos, setPos] = useState(null)
  const cardRef = useRef(null)
  const timer = useRef(null)
  const current = useRef(null) // the element being hovered
  const seq = useRef(0)

  useEffect(() => {
    const mq = window.matchMedia?.('(hover: hover) and (pointer: fine)')
    if (!mq) return undefined
    let enabled = mq.matches
    const onMq = e => { enabled = e.matches; if (!enabled) hide() }
    mq.addEventListener?.('change', onMq)

    function hide() {
      clearTimeout(timer.current)
      current.current = null
      seq.current++
      setCard(null)
      setPos(null)
    }

    const onOver = e => {
      if (!enabled || e.buttons) return // (a button held: something is being dragged)
      const el = e.target?.closest?.('a[href], [data-preview]')
      if (!el || el === current.current) return
      if (el.closest('[data-no-preview], [aria-roledescription="carousel"], .yhp')) return
      const target = previewTarget(el)
      if (!target) return
      // Not for a link to the page you're already on
      const here = previewTarget({ getAttribute: name => (name === 'href' ? window.location.href : null) })
      if (here && here.realm === target.realm && here.id === String(target.id) && here.kind === target.kind) return
      clearTimeout(timer.current)
      current.current = el
      const n = ++seq.current
      setCard(null)
      setPos(null)
      timer.current = setTimeout(() => {
        if (current.current !== el || !el.isConnected) return
        setCard({ target, rect: el.getBoundingClientRect(), data: null, loading: true })
        fetchPreview(target.realm, target.id, target.kind)
          .then(data => { if (seq.current === n) setCard(c => (c ? { ...c, data, loading: false } : c)) })
          .catch(() => { if (seq.current === n) setCard(c => (c ? { ...c, loading: false, failed: true } : c)) })
      }, OPEN_DELAY)
    }
    const onOut = e => {
      const el = current.current
      if (!el) return
      if (e.relatedTarget && el.contains(e.relatedTarget)) return
      if (e.target !== el && !el.contains(e.target)) return
      hide()
    }

    document.addEventListener('pointerover', onOver, true)
    document.addEventListener('pointerout', onOut, true)
    window.addEventListener('scroll', hide, { passive: true, capture: true })
    window.addEventListener('pointerdown', hide, true)
    window.addEventListener('keydown', hide, true)
    window.addEventListener('blur', hide)
    return () => {
      clearTimeout(timer.current)
      mq.removeEventListener?.('change', onMq)
      document.removeEventListener('pointerover', onOver, true)
      document.removeEventListener('pointerout', onOut, true)
      window.removeEventListener('scroll', hide, { capture: true })
      window.removeEventListener('pointerdown', hide, true)
      window.removeEventListener('keydown', hide, true)
      window.removeEventListener('blur', hide)
    }
  }, [])

  // A new page closes any card
  useEffect(() => {
    clearTimeout(timer.current)
    current.current = null
    seq.current++
    setCard(null)
    setPos(null)
  }, [location.key])

  // Position once the card's real height is known
  useEffect(() => {
    if (!card) return
    const h = cardRef.current?.offsetHeight || 220
    setPos(placeCard(card.rect, h))
  }, [card])

  if (!card || (card.failed && !card.data) || (!card.loading && !card.data)) return null
  const meta = REALM_META[card.target.realm]
  const d = card.data
  const accent = meta?.accent || WORLD_THEME.primary
  const style = {
    '--yhp-accent': accent,
    left: pos?.left ?? -9999,
    top: pos?.top ?? -9999,
    width: CARD_W,
    visibility: pos ? 'visible' : 'hidden',
  }
  return createPortal(
    <div ref={cardRef} className={`yhp${pos ? ' is-open' : ''}`} style={style} aria-hidden="true">
      {!d ? (
        <div className="yhp-loading"><span /><span /><span /></div>
      ) : (
        <>
          <div className="yhp-top">
            {d.cover && <img className="yhp-cover" src={d.cover} alt="" />}
            <div className="yhp-head">
              <div className="yhp-realm">{meta?.rune} {meta?.sub}</div>
              <div className="yhp-title">{d.title}</div>
              <div className="yhp-meta">{[d.format, d.year, d.count].filter(Boolean).join(' · ')}</div>
              <div className="yhp-chips">
                {d.score != null && <span className="yhp-score">★ {d.score.toFixed(1)}</span>}
                {d.status && <span className="yhp-chip">{d.status}</span>}
              </div>
            </div>
          </div>
          {d.next && <div className="yhp-next">Episode {d.next.ep} {airingIn(d.next.at)}</div>}
          {d.maker && <div className="yhp-maker">{d.maker}</div>}
          {d.genres.length > 0 && <div className="yhp-genres">{d.genres.map(g => <span key={g}>{g}</span>)}</div>}
          {d.synopsis && <p className="yhp-syn">{d.synopsis}</p>}
        </>
      )}
    </div>,
    document.body,
  )
}
