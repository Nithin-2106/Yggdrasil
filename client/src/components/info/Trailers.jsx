// The title's trailers: YouTube is only asked for a video once one is played
const Disc = () => <span className="nf-play" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M8 5.5v13l11-6.5z" /></svg></span>
const thumb = (key, size) => `https://img.youtube.com/vi/${key}/${size}default.jpg`

export default function Trailers({ trailers, playing, onPlay }) {
  const main = trailers.find(t => t.key === playing) || trailers[0]
  return (
    <div className={`nf-trailers${trailers.length > 1 ? ' has-more' : ''}`}>
      <div className="nf-screen">
        {playing ? (
          <iframe key={main.key} src={`https://www.youtube.com/embed/${main.key}?autoplay=1`} allow="autoplay; encrypted-media" allowFullScreen title={main.name || 'Trailer'} />
        ) : (
          <button type="button" onClick={() => onPlay(main.key)} aria-label={main.name ? `Play trailer: ${main.name}` : 'Play trailer'}>
            <img src={thumb(main.key, 'hq')} alt="" loading="lazy" /><Disc />{main.name && <span className="nf-screen-t">{main.name}</span>}
          </button>
        )}
      </div>
      {trailers.length > 1 && (
        <ul className="nf-clips">
          {trailers.map(t => (
            <li key={t.key}><button type="button" aria-pressed={playing === t.key} onClick={() => onPlay(t.key)}>
              <span><img src={thumb(t.key, 'mq')} alt="" loading="lazy" /></span><b>{t.name || 'Trailer'}</b>
            </button></li>
          ))}
        </ul>
      )}
    </div>
  )
}
