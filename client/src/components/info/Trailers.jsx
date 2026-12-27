// The title's trailers, over the page. YouTube is only asked for a video
// once this opens.
import { useState } from 'react'
import { useFeatureDialog } from '../useFeatureDialog'
import { Overlay } from './Overlay'

/** trailers: [{ key: its YouTube id, name }] */
export default function Trailers({ trailers, onClose }) {
  const [playing, setPlaying] = useState(trailers[0].key)
  const ref = useFeatureDialog(true, onClose)
  const { key, name = 'Trailer' } = trailers.find(t => t.key === playing) || trailers[0]
  return (
    <Overlay ref={ref} label="Trailer" title={name} onClose={onClose}>
      <iframe key={key} className="ip-screen" src={`https://www.youtube.com/embed/${key}?autoplay=1`} allow="autoplay; encrypted-media" allowFullScreen title={name} />
      {trailers.length > 1 && (
        <ul className="ip-clips" aria-label="More videos">
          {trailers.map(t => (
            <li key={t.key}><button type="button" aria-pressed={t.key === key} onClick={() => setPlaying(t.key)}><img src={`https://img.youtube.com/vi/${t.key}/mqdefault.jpg`} alt="" loading="lazy" /><span>{t.name || 'Trailer'}</span></button></li>
          ))}
        </ul>
      )}
    </Overlay>
  )
}
