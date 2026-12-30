import { useEffect, useRef, useState } from 'react'
import axios from 'axios'
import { useHall } from './look'
import { photoUrl } from './people'
import { Dlg, Ico, Pic, TICK } from './parts'

const W = 600, H = 900
/** Move and zoom your own picture inside the frame; it is shrunk before it is kept. */
function Frame({ img, busy, onSave, onBack }) {
  const box = useRef(null), from = useRef(null), [at, setAt] = useState({ x: 0, y: 0, z: 1 })
  // sizes are parts of the frame's own width and height, so any screen agrees
  const fit = Math.max(W / img.naturalWidth, H / img.naturalHeight), w = z => img.naturalWidth * fit * z / W, h = z => img.naturalHeight * fit * z / H
  const hold = v => { const mx = (w(v.z) - 1) / 2, my = (h(v.z) - 1) / 2; return { z: v.z, x: Math.min(mx, Math.max(-mx, v.x)), y: Math.min(my, Math.max(-my, v.y)) } }
  const nudge = (x, y) => setAt(v => hold({ ...v, x: v.x + x, y: v.y + y }))
  const save = () => {
    const c = document.createElement('canvas'); c.width = W; c.height = H
    const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'
    g.fillStyle = '#1a0c13'; g.fillRect(0, 0, W, H)
    g.drawImage(img, (0.5 + at.x - w(at.z) / 2) * W, (0.5 + at.y - h(at.z) / 2) * H, w(at.z) * W, h(at.z) * H)
    // Browsers that can't write WebP answer with a PNG, which would be far larger
    const webp = c.toDataURL('image/webp', .84)
    onSave(webp.startsWith('data:image/webp') ? webp : c.toDataURL('image/jpeg', .86))
  }
  const drop = () => { from.current = null }
  return (
    <div className="lg-crop">
      <div className="lg-frame" ref={box} tabIndex={0} role="group" aria-label="Your photo. Drag, or use the arrow keys, to move it"
        onKeyDown={e => { const d = { ArrowLeft: [-.02, 0], ArrowRight: [.02, 0], ArrowUp: [0, -.02], ArrowDown: [0, .02] }[e.key]; if (d) { e.preventDefault(); nudge(...d) } }}
        onPointerDown={e => { if (from.current) return; e.currentTarget.setPointerCapture(e.pointerId); from.current = [e.clientX, e.clientY, e.pointerId] }}
        onPointerMove={e => { if (from.current?.[2] !== e.pointerId) return; const r = box.current.getBoundingClientRect(), [x, y] = from.current; from.current = [e.clientX, e.clientY, e.pointerId]; nudge((e.clientX - x) / r.width, (e.clientY - y) / r.height) }}
        onPointerUp={drop} onPointerCancel={drop}>
        <img src={img.src} alt="" draggable={false} style={{ width: `${w(at.z) * 100}%`, height: `${h(at.z) * 100}%`, left: `${(0.5 + at.x - w(at.z) / 2) * 100}%`, top: `${(0.5 + at.y - h(at.z) / 2) * 100}%` }} />
      </div>
      <p className="ip-note">Drag the photo to move it.</p>
      <label className="lg-zoom"><span>Zoom</span><input type="range" min="1" max="3" step="0.01" value={at.z} onChange={e => setAt(v => hold({ ...v, z: +e.target.value }))} /></label>
      <div className="lg-acts"><button type="button" className="ip-btn" disabled={busy} onClick={onBack}>Back</button><button type="button" className="ip-btn is-main" disabled={busy} onClick={save}>{busy ? 'Saving…' : 'Use this photo'}</button></div>
    </div>
  )
}

/** person: TMDB's record of them, or undefined while it loads */
export default function PhotoPicker({ id, person, onPick, close }) {
  const hall = useHall(), now = hall.photo(id), [link, setLink] = useState(''), [say, setSay] = useState(''), [img, setImg] = useState(null), [busy, setBusy] = useState(false)
  const url = useRef(''), open = useRef(true)
  useEffect(() => { open.current = true; return () => { open.current = false; URL.revokeObjectURL(url.current) } }, [])
  const shots = [...new Set([now, ...(person?.photos || []).map(photoUrl)].filter(Boolean))]
  const take = src => { onPick(src); close() }
  const openPicture = (src, ok, bad) => { const i = new Image(); i.onload = () => open.current && ok(i); i.onerror = () => { if (open.current) { setBusy(false); setSay(bad) } }; i.src = src }
  const choose = e => {
    const f = e.target.files[0]; e.target.value = ''; if (!f) return
    URL.revokeObjectURL(url.current); url.current = URL.createObjectURL(f); setSay('')
    openPicture(url.current, setImg, 'This file isn’t a picture the browser can open. Try a JPG or PNG.')
  }
  const upload = async src => {
    setBusy(true); setSay('')
    try {
      const { data } = await axios.post('/api/account/legend-photo', { data: src.split(',')[1] })
      if (open.current) take(data.url)
    } catch (err) {
      if (open.current) { setBusy(false); setSay(err.response?.data?.message || 'Couldn’t save the photo. Check your connection and try again.') }
    }
  }
  const useLink = e => {
    e.preventDefault(); const v = link.trim()
    if (!/^https:\/\/\S+$/i.test(v)) { setSay('Paste a full link that starts with https://'); return }
    if (v.length > 2000) { setSay('That link is too long. Try uploading the photo instead.'); return }
    setBusy(true); setSay('')
    openPicture(v, () => take(v.replace(/^https/i, 'https')), 'No picture opened from that link. The site may block it, so try uploading the photo instead.')
  }
  return (
    <Dlg title={img ? 'Fit your photo' : `A photo for ${hall.name(id)}`} close={close}>
      {img ? <Frame img={img} busy={busy} onSave={upload} onBack={() => { setImg(null); setSay('') }} /> : <>
        {shots.length > 0 && <ul className="lg-shots">{shots.map((s, i) => <li key={s}><button type="button" aria-pressed={s === now} aria-label={`Photo ${i + 1}`} onClick={() => (s === now ? close() : take(s))}><Pic src={s} sizes="110px" />{s === now && <span><Ico d={TICK} /></span>}</button></li>)}</ul>}
        <label className="ip-btn lg-up"><Ico d="M12 16V4M7 9l5-5 5 5M4 16v4h16v-4" />Upload your own<input type="file" accept="image/*" onChange={choose} /></label>
        <form className="lg-line" noValidate onSubmit={useLink}>
          <label><span>Or paste a link to a picture</span><input type="url" inputMode="url" value={link} placeholder="https://" onChange={e => setLink(e.target.value)} /></label>
          <button type="submit" className="ip-btn" disabled={busy || !link.trim()}>{busy ? 'Opening…' : 'Use it'}</button>
        </form>
      </>}
      <p className="lg-oops" role="status">{say}</p>
    </Dlg>
  )
}
