// Related titles (AniList): sequels, side stories, the manga behind the anime
import { Link } from 'react-router-dom'
import Rail from '../Rail'
import { anilistPosterProps } from '../../utils/display'

export default function Related({ items, look: { C, glass, Emblem } }) {
  return (
    <Rail label="Related titles" colors={{ C, glass }} style={{ gap: 14, paddingTop: 6 }}>
      {items.map(r => {
        const Box = r.to ? Link : 'div', poster = anilistPosterProps(r.cover, '132px')
        return (
          <Box key={r.key} className="nf-rel" {...(r.to ? { to: r.to, 'aria-label': `${r.badge}: ${r.title}` } : {})}>
            <span className="nf-face">{poster.src ? <img {...poster} alt="" loading="lazy" decoding="async" /> : <span className="nf-nocover"><Emblem size={24} color={C.textDim} strokeWidth={1.2} /></span>}<em>{r.badge}</em></span>
            <b>{r.title}</b>{r.meta && <span className="nf-sub">{r.meta}</span>}
          </Box>
        )
      })}
    </Rail>
  )
}
