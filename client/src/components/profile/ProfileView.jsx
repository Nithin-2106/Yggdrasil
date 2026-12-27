// A character's or a person's page, the same in every realm: who they are in
// the framed box, what is told about them, and then everything they are in,
// which the realm hands over as sections (Works, People).
//
//   look        { C, glass, shade, Emblem, RuneStone, KnotRule, Filigree }
//   photos      [{ src, small }], the first one shown first
//   name, native, others: [other names], spoilerNames
//   favourites  how many people chose them, where the site counts that
//   facts       [{ label, value: text or tokens }]
//   about       { tokens, length }
import { useState } from 'react'
import { themeVars } from '../featureTheme'
import Section from './Section'
import RichText from './RichText'
import { BackButton } from './ProfileStates'
import '@fontsource/metamorphous/400.css'
import '../carved.css'
import '../archive/Archive.css'
import './Profile.css'

const LONG = 700, FEW_NAMES = 6
const Heart = () => <svg className="yf-i" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" stroke="none" d="M12 21s-7.5-4.6-9.6-9.3C1 8.6 2.9 5 6.4 5c2 0 3.5 1.1 4.3 2.4h2.6C14.1 6.1 15.6 5 17.6 5c3.5 0 5.4 3.6 4 6.7C19.5 16.4 12 21 12 21z" /></svg>

function Portrait({ photos, name, look: { C, Emblem, Filigree } }) {
  const [at, setAt] = useState(0)
  const photo = photos[at]
  return (
    <div className="pf-photo">
      <div className="nf-poster">
        {photo ? <img src={photo.src} alt={name} /> : <span className="nf-nocover"><Emblem size={44} color={C.textDim} strokeWidth={1.2} /></span>}
        <Filigree color={C.gold} size={14} opacity={0.8} />
      </div>
      {photos.length > 1 && (
        <div className="pf-photos hide-scroll" role="group" aria-label="More photos">
          {photos.map((p, i) => (
            <button key={p.src} type="button" aria-pressed={i === at} aria-label={`Photo ${i + 1} of ${photos.length}`} onClick={() => setAt(i)}>
              <img src={p.small} alt="" loading="lazy" />
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

function Names({ name, native, others = [], spoilerNames = [] }) {
  const [shown, setShown] = useState(false)
  const known = [...new Set(others)].filter(n => n && n !== name && n !== native).slice(0, FEW_NAMES)
  return (
    <div>
      <h2>{name}</h2>
      {native && native !== name && <p className="pf-native">{native}</p>}
      {known.length > 0 && <p className="nf-alt">Also known as {known.join(', ')}</p>}
      {spoilerNames.length > 0 && (shown
        ? <p className="nf-alt pf-spoiled">{spoilerNames.join(', ')}</p>
        : <button type="button" className="pf-spoiler" onClick={() => setShown(true)}>Show {spoilerNames.length} spoiler name{spoilerNames.length > 1 ? 's' : ''}</button>)}
    </div>
  )
}

function About({ about: { tokens, length }, look }) {
  const [open, setOpen] = useState(false)
  const long = length > LONG
  return (
    <Section look={look} title="About" rune="ᚱ">
      <div className={`nf-story${long && !open ? ' is-cut' : ''}`}><RichText tokens={tokens} /></div>
      {long && <button type="button" className="nf-more" aria-expanded={open} onClick={() => setOpen(o => !o)}>{open ? 'Show less' : 'Read it all'}</button>}
    </Section>
  )
}

export default function ProfileView({ view, onBack, children }) {
  const { look, photos, favourites, facts, about } = view
  const { C, shade, Filigree } = look
  return (
    <div className="yf nf ar pf" style={{ ...themeVars(C), '--nf-tc': C.primary, '--nf-shade': shade, '--nf-aurora': C.aurora, '--ar-veil': C.veil }}>
      <BackButton onBack={onBack} />
      <header className="nf-hero">
        <div className="nf-veil" aria-hidden="true" />
        <Filigree color={C.gold} size={18} opacity={0.65} inset={12} />
        <Portrait photos={photos} name={view.name} look={look} />
        <div className="nf-main">
          <Names {...view} />
          {favourites > 0 && <p className="pf-loved"><Heart /><b>{favourites.toLocaleString()}</b> favourites</p>}
          {facts.length > 0 && (
            <dl className="pf-facts">
              {facts.map(f => <div key={f.label}><dt>{f.label}</dt><dd>{Array.isArray(f.value) ? <RichText tokens={f.value} /> : f.value}</dd></div>)}
            </dl>
          )}
        </div>
      </header>
      {about?.tokens.length > 0 && <About about={about} look={look} />}
      {children}
    </div>
  )
}
