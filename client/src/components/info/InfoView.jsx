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
//   crowd       { from: 'AniList', score, votes }, ratings: other sites' (Ratings.jsx), if any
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
import { useState } from 'react'
import { useAuth } from '../../context/AuthContext'
import { useMediaQuery } from '../../hooks/useMediaQuery'
import { useForYou } from '../../utils/useForYou'
import { themeVars } from '../featureTheme'
import { Doorway, End } from './Carving'
import { Acts, Scores, Title } from './Head'
import { People, Tiles } from './Lists'
import { Details, Story } from './Story'
import Photos from './Photos'
import Record from './Record'
import Tabs from './Tabs'
import Trailers from './Trailers'
import WhereToWatch from './WhereToWatch'
import { knot } from './infoFormat'
import { useTab } from './useTab'
import '../carved.css'
import './InfoView.css'

const count = list => list.reduce((n, g) => n + (g.items || g.images).length, 0)

export default function InfoView({ view, children }) {
  const { look, art, mine, trailers = [], episodes, releases, people: groups = [], photos = [], related = [], recs } = view
  const { C } = look
  const wide = useMediaQuery('(min-width: 1180px)'), phone = useMediaQuery('(max-width: 759px)')
  const [playing, setPlaying] = useState(false)
  // Until you score it: what the sites' ratings would probably be from you
  const { user } = useAuth(), unscored = mine.state === 'out' || (mine.state === 'in' && !mine.entry.rating)
  const forYou = useForYou(user && unscored ? String(user.id ?? user._id) : null, view.realm)
  const people = groups.filter(g => g.items.length)
  const alike = recs && (recs.state !== 'ready' || recs.items.length > 0)

  const tabs = [
    { key: 'overview', label: 'Overview', rune: 'ᚱ' },
    episodes && { key: 'episodes', label: 'Episodes', rune: 'ᛖ', count: episodes.count },
    people.length > 0 && { key: 'people', label: people[0].title, rune: 'ᛗ', count: count(people) },
    photos.length > 0 && { key: 'photos', label: 'Photos', rune: 'ᛒ', count: count(photos) },
    (related.length > 0 || alike) && { key: 'related', label: related.length ? 'Related' : 'Similar', rune: 'ᚦ' },
  ].filter(Boolean)
  const { open, openTab, panel } = useTab(tabs)
  // "See all" is gone once its tab opens, so the tab's content takes the focus
  const seeAll = key => { openTab(key); requestAnimationFrame(() => panel.current?.focus({ preventScroll: true })) }

  const poster = <Doorway look={look} cover={view.cover} title={view.title} />
  const acts = <Acts view={view} onTrailer={trailers.length ? () => setPlaying(true) : null} />
  const record = <Record look={look} realm={view.realm} mine={mine} />
  const details = <Details view={view} />
  const where = view.where && <WhereToWatch look={look} {...view.where} />
  const scores = <Scores key={view.ratings && `${view.ratings.kind}:${view.ratings.id}`} crowd={view.crowd} more={view.ratings} forYou={forYou} mine={mine} phone={phone} />
  const few = phone || wide ? 6 : 4
  const relatedTiles = limit => <Tiles look={look} title="Related titles" rune="ᚦ" items={related} limit={limit} onAll={() => seeAll('related')} />
  const alikeTiles = limit => alike && <Tiles look={look} title="You may also like" rune="ᚷ" {...recs} limit={limit} onAll={() => seeAll('related')} />

  const main = (
    <>
      <Tabs label="About this title" tabs={tabs} open={open} phone={phone} onOpen={openTab} />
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
          <div className="ip-col">{poster}{acts}{where}</div>
          <div className="ip-col"><header><Title view={view} />{scores}</header>{main}</div>
          <div className="ip-col">{record}{details}</div>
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
