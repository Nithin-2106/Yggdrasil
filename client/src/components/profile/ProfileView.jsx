// A character's or a person's page, the same in every realm and laid out like
// a title's: their photo and the facts at one side, and beside them who they
// are, how much of their work is on your list, and all of it in tables.
//
// view, as plain values:
//   look        { C, Emblem, Filigree }
//   person      a person, not a character
//   name, native, others: [other names], spoilerNames
//   meta        ['Actor', 'Seoul'], likes: how many made them a favourite
//   photo       their portrait, photos: [{ thumb, large }], more of them
//   facts       [{ label, value: text or tokens }]
//   about       { tokens, length }
//   act         a button under the name, if any
//   works       see works.js, unit: 'Eps' | 'Ch.'
//   none        said when there are no works to show
//   people      { title, rune, items } for the second tab (see info/Lists.jsx)
//   rest        { hasMore, loading, failed, more }, works still to come
// list: your own list (useWorkList.js) with
//   STATUS_CONFIG, plan, form(entry, close): the form to edit an entry
import { useMemo, useState } from 'react'
import { useMediaQuery } from '../../hooks/useMediaQuery'
import { ratingLabel } from '../../utils/display'
import { themeVars } from '../featureTheme'
import SerpentScore from '../score/SerpentScore'
import { Card, Doorway, End } from '../info/Carving'
import { Title } from '../info/Head'
import { People, Tiles } from '../info/Lists'
import { Details } from '../info/Story'
import Photos from '../info/Photos'
import Tabs from '../info/Tabs'
import { knot } from '../info/infoFormat'
import { useTab } from '../info/useTab'
import RichText from './RichText'
import WorkTable from './WorkTable'
import { bestKnown, grouped, tally } from './works'
import '../carved.css'
import '../info/InfoView.css'
import './Profile.css'

const LONG = 560, FEW_NAMES = 6
// "Known for" is worth its place only beside a long list
const MANY = 12

function Tally({ works, list, more, only, onOnly }) {
  const { titles, from, to, mine, average } = useMemo(() => tally(works, list.find), [works, list.find])
  const failed = list.signedIn && list.failed
  return (
    <div className="ip-scores pr-tally">
      <div>
        <span><b>{titles}{more && '+'}</b><small>{titles === 1 ? 'title' : 'titles'}{from && <span className="pr-years">, {from === to ? from : `${from} to ${to}`}</span>}</small></span>
      </div>
      {list.signedIn && (
        <>
          <button type="button" aria-pressed={failed ? undefined : only} disabled={!failed && !mine} onClick={failed ? list.retry : onOnly}>
            <span><b>{list.ready ? mine : '–'}</b><small>{failed ? 'Try again' : only ? 'Showing mine' : 'on my list'}</small></span>
          </button>
          <div><SerpentScore rating={average} blank="?" /><span><b className="ip-word">{average ? ratingLabel(average) : 'Not rated'}</b><small>My average</small></span></div>
        </>
      )}
    </div>
  )
}

function About({ look, about: { tokens, length } }) {
  const [open, setOpen] = useState(false)
  const long = length > LONG
  return (
    <Card look={look} title="About" rune="ᚱ">
      {tokens.length ? <div className={`ip-story${long && !open ? ' is-cut' : ''}`}><RichText tokens={tokens} /></div> : <p className="ip-note">Nothing has been written about them yet.</p>}
      {long && <button type="button" className="ip-link" aria-expanded={open} onClick={() => setOpen(o => !o)}>{open ? 'Show less' : 'Read more'}</button>}
    </Card>
  )
}

function Names({ others, spoilers }) {
  const [shown, setShown] = useState(false)
  return (
    <>
      {others.join(', ')}
      {spoilers.length > 0 && (shown
        ? <span className="pr-spoiled">{others.length > 0 && ', '}{spoilers.join(', ')}</span>
        : <> <button type="button" className="pr-spoiler" onClick={() => setShown(true)}>Show {spoilers.length} spoiler{spoilers.length > 1 ? 's' : ''}</button></>)}
    </>
  )
}

function factsOf({ name, native, others, spoilerNames = [], facts }) {
  const names = [...new Set(others)].filter(n => n && n !== name && n !== native).slice(0, FEW_NAMES)
  return [
    ...facts.map(f => (Array.isArray(f.value) ? { ...f, value: <RichText tokens={f.value} /> } : f)),
    (names.length > 0 || spoilerNames.length > 0) && { label: 'Also called', value: <Names others={names} spoilers={spoilerNames} /> },
  ].filter(Boolean)
}

/** Few have so long a career that some of it still waits */
function Rest({ rest: { loading, failed, more } }) {
  return (
    <p className="pr-rest" role="status">
      {failed && !loading && 'The rest couldn’t be loaded. '}
      {loading ? 'Finding the rest of their work…' : <button type="button" className="ip-btn" onClick={more}>{failed ? 'Try again' : 'Load more of their work'}</button>}
    </p>
  )
}

export default function ProfileView({ view, list }) {
  const { look, works, people, photos, rest } = view
  const phone = useMediaQuery('(max-width: 759px)'), wide = useMediaQuery('(min-width: 1180px)')
  const [wantsMine, setWantsMine] = useState(false)
  // The open form with the entry it was opened for: it stays, and what was
  // typed with it, even if the session ends meanwhile
  const [editing, setEditing] = useState(null)
  const groups = useMemo(() => photos.length > 0 && [{ title: 'Photos', rune: 'ᛒ', poster: true, images: photos }], [photos])
  const mine = useMemo(() => works.filter(w => list.find(w)), [works, list.find])
  const only = wantsMine && mine.length > 0
  const shown = only ? mine : works
  const tables = useMemo(() => grouped(shown), [shown])
  const best = useMemo(() => (view.person ? bestKnown(works) : []), [view.person, works])

  const tabs = [
    { key: 'overview', label: 'Overview', rune: 'ᚱ' },
    people?.items.length > 0 && { key: 'people', label: people.title, rune: people.rune, count: people.items.length },
    groups && { key: 'photos', label: 'Photos', rune: 'ᛒ', count: photos.length },
  ].filter(Boolean)
  const { open, openTab, panel } = useTab(tabs)

  const few = phone ? 6 : wide ? 7 : 4
  const tile = w => {
    const status = list.find(w)?.status
    return { key: w.key, to: w.to, cover: w.poster, title: w.title, sub: w.year && String(w.year), corner: w.score, label: w.score && `Score ${w.score}`, listed: status && { text: status, color: list.STATUS_CONFIG[status]?.color } }
  }
  const own = { ...list, onEdit: setEditing }

  const poster = <Doorway look={look} cover={{ src: view.photo }} title={view.name} />
  const details = <Details view={{ look, facts: factsOf(view) }} />
  const head = <div className="pr-head"><Title view={{ title: view.name, subtitles: [view.native], accent: look.C.primary, meta: [...view.meta, view.likes > 0 && `${view.likes.toLocaleString()} favourites`] }} />{view.act}</div>
  const sums = <Tally works={works} list={list} more={rest?.hasMore} only={only} onOnly={() => { setWantsMine(!only); openTab('overview') }} />
  const main = (
    <>
      {tabs.length > 1 && <Tabs label={`About ${view.name}`} tabs={tabs} open={open} phone={phone} counts onOpen={openTab} />}
      <div className="ip-panel" {...(tabs.length > 1 && { id: 'ip-panel', role: 'tabpanel', 'aria-labelledby': `ip-tab-${open}` })} ref={panel}>
        {open === 'overview' && (
          <>
            {!only && <About look={look} about={view.about} />}
            {!only && phone && details}
            {!only && best.length > MANY && <Tiles look={look} title="Known for" rune="ᚾ" items={best.slice(0, few).map(tile)} />}
            {tables.map(([group, rows]) => <WorkTable key={group} look={look} group={group} works={rows} unit={view.unit} list={own} />)}
            {!works.length && !rest?.hasMore && <p className="ip-note pr-none">{view.none}</p>}
            {rest?.hasMore && <Rest rest={rest} />}
            <End look={look} />
          </>
        )}
        {open === 'people' && <People look={look} {...people} full />}
        {open === 'photos' && <Photos look={look} groups={groups} full />}
      </div>
    </>
  )

  return (
    <div className="yf ip pr" style={{ ...themeVars(look.C), '--ip-knot': knot(look.C.gold) }}>
      {phone ? (
        <div className="ip-page"><div className="ip-col"><div className="ip-top">{poster}{head}</div>{sums}{main}</div></div>
      ) : (
        <div className="ip-page">
          <div className="ip-col">{poster}{details}</div>
          <div className="ip-col"><header>{head}{sums}</header>{main}</div>
        </div>
      )}
      {editing && list.form(editing, () => setEditing(null))}
    </div>
  )
}
