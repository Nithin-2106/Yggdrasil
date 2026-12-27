// A title's page, the same in every realm. On a computer the poster and what
// you can do stand on the left, your record and the facts on the right, and
// everything there is to explore between them, behind tabs; on a phone it is
// one column. A realm hands over its title as plain values:
//
//   look        { C, Emblem, Filigree }
//   accent      the colour of the title's type
//   art         { src, soft } behind the top (soft: a poster stands in)
//   cover       the poster's <img> props
//   title, subtitles: [text], meta: ['Anime series', '2026', '12 episodes', { text: 'Airing', live: true }]
//   crowd       { from: 'AniList', score, votes }
//   mine        { state: 'checking' | 'failed' | 'out' | 'in', entry, status: { color, rune },
//                 progress (useProgress.js), times: { label, count }, on, onOpen, onRetry }
//   compareTo, storyTo (its Story map, if it has other parts), trailers: [{ key, name }]
//   synopsis    { text, lang }, genres: [{ label, to }], tags: [{ name, spoiler }]
//   facts       see Details in Story.jsx
//   where       props for WhereToWatch, or null
//   episodes    { count, render({ full, onAll }) }, or null
//   releases    Valhalla's release ledger, where the others have episodes
//   people      [{ title, rune, items }], see Lists.jsx
//   photos      [{ title, rune, poster, images }], see Photos.jsx
//   related     titles for Tiles in Lists.jsx
//   recs        { state, items, onRetry, ref } for Tiles
import { useEffect, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useMediaQuery } from '../../hooks/useMediaQuery'
import { themeVars } from '../featureTheme'
import { Doorway, End } from './Carving'
import { Acts, Scores, Title } from './Head'
import { People, Tiles } from './Lists'
import { Details, Story } from './Story'
import Photos from './Photos'
import Record from './Record'
import Trailers from './Trailers'
import WhereToWatch from './WhereToWatch'
import { knot } from './infoFormat'
import '@fontsource/metamorphous/400.css'
import '../carved.css'
import './InfoView.css'

const count = list => list.reduce((n, g) => n + (g.items || g.images).length, 0)

/** A side column that stays in view; its height decides where it stops. */
function Side({ children }) {
  const ref = useRef(null)
  useEffect(() => {
    const el = ref.current
    if (!el || typeof ResizeObserver === 'undefined') return undefined
    const watch = new ResizeObserver(() => el.style.setProperty('--ip-h', `${el.offsetHeight}px`))
    watch.observe(el)
    return () => watch.disconnect()
  }, [])
  return <div className="ip-col ip-side" ref={ref}>{children}</div>
}

function Tabs({ tabs, open, phone, onOpen }) {
  const ref = useRef(null)
  // The open one is never out of sight at the edge of a narrow screen
  useEffect(() => {
    const bar = ref.current, tab = bar?.querySelector('[aria-selected="true"]')
    if (tab) bar.scrollLeft = tab.offsetLeft - (bar.clientWidth - tab.offsetWidth) / 2
  }, [open, tabs.length])
  const onKeyDown = e => {
    const at = tabs.findIndex(t => t.key === open)
    const to = { ArrowRight: (at + 1) % tabs.length, ArrowLeft: (at - 1 + tabs.length) % tabs.length, Home: 0, End: tabs.length - 1 }[e.key]
    if (to === undefined) return
    e.preventDefault()
    onOpen(tabs[to].key)
    ref.current.children[to].focus()
  }
  return (
    <div className="ip-tabs" role="tablist" aria-label="About this title" ref={ref} onKeyDown={onKeyDown}>
      {tabs.map(t => (
        <button key={t.key} type="button" role="tab" id={`ip-tab-${t.key}`} aria-controls="ip-panel" aria-selected={t.key === open} tabIndex={t.key === open ? 0 : -1} onClick={() => onOpen(t.key)}>
          {!phone && <i aria-hidden="true">{t.rune}</i>}{t.label}{!phone && t.count > 0 && <small aria-hidden="true">{t.count}</small>}
        </button>
      ))}
    </div>
  )
}

export default function InfoView({ view, children }) {
  const { look, art, mine, trailers = [], episodes, releases, people: groups = [], photos = [], related = [], recs } = view
  const { C } = look
  const wide = useMediaQuery('(min-width: 1180px)'), phone = useMediaQuery('(max-width: 759px)')
  const [playing, setPlaying] = useState(false)
  // The open tab is in the address, so Back returns to it
  const [params, setParams] = useSearchParams()
  const panel = useRef(null)
  const people = groups.filter(g => g.items.length)
  const alike = recs && (recs.state !== 'ready' || recs.items.length > 0)

  const tabs = [
    { key: 'overview', label: 'Overview', rune: 'ᚱ' },
    episodes && { key: 'episodes', label: 'Episodes', rune: 'ᛖ', count: episodes.count },
    people.length > 0 && { key: 'people', label: people[0].title, rune: 'ᛗ', count: count(people) },
    photos.length > 0 && { key: 'photos', label: 'Photos', rune: 'ᛒ', count: count(photos) },
    (related.length > 0 || alike) && { key: 'related', label: related.length ? 'Related' : 'Similar', rune: 'ᚦ' },
  ].filter(Boolean)
  const asked = params.get('tab')
  const open = tabs.some(t => t.key === asked) ? asked : 'overview'

  const openTab = key => {
    setParams(prev => {
      const next = new URLSearchParams(prev)
      if (key === 'overview') next.delete('tab')
      else next.set('tab', key)
      return next
    }, { replace: true })
  }
  // From further down, a tab opens at its top
  const shown = useRef(open)
  useEffect(() => {
    if (shown.current === open) return
    shown.current = open
    const el = panel.current
    if (el && el.getBoundingClientRect().top < (parseFloat(getComputedStyle(el).scrollMarginTop) || 0)) el.scrollIntoView({ block: 'start', behavior: 'instant' })
  }, [open])
  // "See all" is gone once its tab opens, so the tab's content takes the focus
  const seeAll = key => { openTab(key); requestAnimationFrame(() => panel.current?.focus({ preventScroll: true })) }

  const poster = <Doorway look={look} cover={view.cover} title={view.title} />
  const acts = <Acts view={view} onTrailer={trailers.length ? () => setPlaying(true) : null} />
  const record = <Record look={look} realm={view.realm} mine={mine} />
  const details = <Details view={view} />
  const where = view.where && <WhereToWatch look={look} {...view.where} />
  const scores = <Scores crowd={view.crowd} mine={mine} phone={phone} />
  const few = phone || wide ? 6 : 4
  const relatedTiles = limit => <Tiles look={look} title="Related titles" rune="ᚦ" items={related} limit={limit} onAll={() => seeAll('related')} />
  const alikeTiles = limit => alike && <Tiles look={look} title="You may also like" rune="ᚷ" {...recs} limit={limit} onAll={() => seeAll('related')} />

  const main = (
    <>
      <Tabs tabs={tabs} open={open} phone={phone} onOpen={openTab} />
      <div className="ip-panel" id="ip-panel" role="tabpanel" aria-labelledby={`ip-tab-${open}`} tabIndex={-1} ref={panel}>
        {open === 'overview' && (
          <>
            <Story view={view} />
            {phone && <>{details}{where}</>}
            {episodes && episodes.render({ full: false, onAll: () => seeAll('episodes') })}
            {releases}
            {people.length > 0 && <People {...people[0]} look={look} onAll={() => seeAll('people')} />}
            {photos.length > 0 && <Photos look={look} groups={photos} onAll={() => seeAll('photos')} />}
            {relatedTiles(few)}
            {alikeTiles(few)}
            <End look={look} />
          </>
        )}
        {open === 'episodes' && episodes.render({ full: true })}
        {open === 'people' && people.map(g => <People key={g.title} {...g} look={look} full />)}
        {open === 'photos' && <Photos look={look} groups={photos} full />}
        {open === 'related' && <>{relatedTiles()}{alikeTiles()}</>}
      </div>
    </>
  )

  return (
    <div className="yf ip" style={{ ...themeVars(C), '--ip-knot': knot(C.gold) }}>
      {art?.src && <div className={`ip-art${art.soft ? ' is-soft' : ''}`} aria-hidden="true"><img src={art.src} alt="" /></div>}
      {phone ? (
        <div className="ip-page">
          <div className="ip-col">
            <div className="ip-top">{poster}<Title view={view} /></div>
            {scores}
            {acts}
            {mine.state === 'in' && record}
            {main}
          </div>
        </div>
      ) : wide ? (
        <div className="ip-page">
          <Side>{poster}{acts}{where}</Side>
          <div className="ip-col"><header><Title view={view} />{scores}</header>{main}</div>
          <Side>{record}{details}</Side>
        </div>
      ) : (
        <div className="ip-page">
          <div className="ip-col">{poster}{acts}{record}{details}{where}</div>
          <div className="ip-col"><header><Title view={view} />{scores}</header>{main}</div>
        </div>
      )}
      {playing && <Trailers trailers={trailers} onClose={() => setPlaying(false)} />}
      {children}
    </div>
  )
}
