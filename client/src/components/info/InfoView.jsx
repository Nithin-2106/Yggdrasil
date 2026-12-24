// A title's page, the same in every realm: what it is, your own record of it,
// the story beside the facts, and then everything there is to explore, always
// in this order. A realm hands over its title as plain values (`view`, below)
// and its own live sections (where to watch, episodes, the saga...).
//
//   look        { C, glass, shade, Emblem, RuneStone, KnotRule, Filigree }
//   accent      the colour of the title's type
//   art         { src, soft } behind the hero (soft: a poster stands in)
//   cover       the poster's <img> props
//   badges      [{ text, color, live }]
//   title, year, subtitles: [text]
//   crowd       { from: 'AniList', score, note }
//   numbers     [{ label, value }]
//   genres      [{ label, to }]
//   credits     [{ label, people: [{ name, to }] }]
//   mine        { state: 'checking' | 'failed' | 'out' | 'in', entry, status: { color, rune },
//                 progress: { label, text, pct }, times: { label, count }, on, onOpen, onRetry }
//   compareTo, trailers: [{ key, name }]
//   synopsis    { text, lang }, facts: [{ label, value }], tags: { label, list: [{ name, spoiler }] }
//   where, parts, saga, images, history, recs   the realm's own sections, or null
//   people      [{ title, rune, items: [{ key, image, name, sub, subTo, subLabel, main, to }] }]
//   related     [{ key, to, cover, title, badge, meta }]
import { useRef, useState } from 'react'
import { themeVars } from '../featureTheme'
import InfoHero from './InfoHero'
import MyRecord from './MyRecord'
import Story from './Story'
import Trailers from './Trailers'
import People from './People'
import Related from './Related'
import Section from './Section'
import '../carved.css'
import './Info.css'

export default function InfoView({ view, children }) {
  const { look, mine, trailers = [], people = [], related = [] } = view
  const { C, shade } = look
  const [playing, setPlaying] = useState(null) // the trailer that runs, by key
  const trailerRef = useRef(null)
  const play = key => {
    setPlaying(key)
    const calm = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    requestAnimationFrame(() => trailerRef.current?.scrollIntoView({ behavior: calm ? 'auto' : 'smooth', block: 'center' }))
  }

  return (
    <div className="yf nf" style={{ ...themeVars(C), '--nf-tc': view.accent, '--nf-shade': shade, '--nf-aurora': C.aurora }}>
      <InfoHero view={view} onTrailer={trailers.length ? () => play(trailers[0].key) : null} />
      {mine.state === 'in' && <MyRecord mine={mine} />}
      <Story view={view} />
      {trailers.length > 0 && (
        <Section look={look} title={trailers.length > 1 ? 'Trailers' : 'Trailer'} rune="ᚢ" count={trailers.length > 1 ? trailers.length : null} ref={trailerRef}>
          <Trailers trailers={trailers} playing={playing} onPlay={setPlaying} />
        </Section>
      )}
      <div className="nf-slot">{view.where}</div>
      <div className="nf-slot">{view.parts}</div>
      <div className="nf-slot">{view.saga}</div>
      {people.filter(p => p.items.length).map(p => (
        <Section key={p.title} look={look} title={p.title} rune={p.rune} count={p.items.length}><People items={p.items} what={p.title.toLowerCase()} look={look} /></Section>
      ))}
      <div className="nf-slot">{view.images}</div>
      {related.length > 0 && (
        <Section look={look} title="Related titles" rune="ᚦ" count={related.length}><Related items={related} look={look} /></Section>
      )}
      <div className="nf-slot">{view.history}</div>
      <div className="nf-slot">{view.recs}</div>
      {children}
    </div>
  )
}
