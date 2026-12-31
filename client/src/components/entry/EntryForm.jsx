// The add/edit window, the same in every realm: the cover on the left, and a
// carved board with your status, progress, score, dates and notes. The cover
// and title stay put while the rest scrolls. A realm's
// entry/useEntryForm (over the shared one here) keeps the state and saves:
//   entry, title, year, notice, error, form, set, setStatus, setDate
//   counter        { current, total, setCurrent, setTotal, fill } or null (a film)
//   times          [value, setValue]
//   coverOverride, setCover, coverTyped, coverSrc, setCoverBroken, restoreCover
//   platName, setPlatName, platUrl, setPlatUrl, addPlat, removePlat, tagEntries
//   signedOut, signIn, saving, deleting, confirmDelete, requestClose, save, remove
// kit: { look, statuses, unit: 'Episode', units: 'episodes', done: 'watched',
//        again: 'Times watched', on: 'Where you watch it', half, review }
// kinds / season: a realm's own choices, as [{ label, value, options, onChange }]
import { useId, useRef } from 'react'
import { createPortal } from 'react-dom'
import { notStarted, themeVars } from '../featureTheme'
import { TagInput } from '../Tags'
import { useFeatureDialog } from '../useFeatureDialog'
import { useMediaQuery } from '../../hooks/useMediaQuery'
import { radioKeys } from '../../utils/radioKeys'
import ScorePicker from '../score/ScorePicker'
import '../carved.css'
import '../Features.css'
import './EntryForm.css'

const Cross = () => <svg className="yf-i" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
const enter = fn => e => { if (e.key === 'Enter' && !e.nativeEvent.isComposing) { e.preventDefault(); fn() } }
const today = () => { const d = new Date(); return [d.getFullYear(), String(d.getMonth() + 1).padStart(2, '0'), String(d.getDate()).padStart(2, '0')].join('-') }

function Choice({ label, value, options, onChange }) {
  return (
    <label className="ef-field"><span>{label}</span>
      <select value={value ?? ''} onChange={e => onChange(e.target.value)}>{options.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}</select>
    </label>
  )
}

function Progress({ counter, kit, season, labelId }) {
  const { current, total, setCurrent, setTotal, fill } = counter
  const now = Number(current) || 0, all = Number(total) || 0
  const step = by => setCurrent(String(Math.max(0, all ? Math.min(all, now + by) : now + by)))
  return (
    <div className="ef-progress" role="group" aria-labelledby={labelId}>
      {season && <Choice {...season} />}
      <div className="ef-count">
        <button type="button" onClick={() => step(-1)} disabled={now <= 0} aria-label={`One ${kit.unit.toLowerCase()} less`}>−</button>
        <input type="number" min="0" step={kit.half ? '0.5' : '1'} inputMode={kit.half ? 'decimal' : 'numeric'} aria-label={`${kit.units} ${kit.done}`} value={current ?? ''} onChange={e => setCurrent(e.target.value)} />
        <button type="button" onClick={() => step(1)} disabled={all > 0 && now >= all} aria-label={`One ${kit.unit.toLowerCase()} more`}>+</button>
        <span aria-hidden="true">of</span>
        <input type="number" min="0" step="1" inputMode="numeric" aria-label={`Total ${kit.units.toLowerCase()}`} placeholder="?" value={total ?? ''} onChange={e => setTotal(e.target.value)} />
        {all > 0 && <button type="button" className="ef-all" onClick={fill} disabled={now === all} aria-label={`Mark all ${all} ${kit.units.toLowerCase()} ${kit.done}`}>All</button>}
      </div>
      {all > 0 && (
        <input
          type="range" className="ef-range" min="0" max={all} step="1" value={Math.min(now, all)} aria-label={`Drag to set ${kit.units.toLowerCase()} ${kit.done}`}
          style={{ '--at': `${Math.min(100, (now / all) * 100)}%` }} onChange={e => setCurrent(e.target.value)}
        />
      )}
      {kit.half && <p className="ef-hint">Half chapters are fine, like 45.5</p>}
    </div>
  )
}

function DateField({ id, label, value, onChange }) {
  return (
    <div className="ef-field"><label htmlFor={id}>{label}</label>
      <div className="ef-date">
        <input id={id} type="date" value={value?.split('T')[0] ?? ''} onChange={e => onChange(e.target.value || null)} />
        <button type="button" onClick={() => onChange(today())} aria-label={`${label}: today`}>Today</button>
      </div>
    </div>
  )
}

export default function EntryForm({ f, kit, kinds = [], season }) {
  const { entry, form, set } = f
  const { look: { C, Emblem, shade }, statuses } = kit
  const uid = useId()
  const id = name => `${uid}-${name}`
  // Escape closes, Tab stays inside, the page behind stands still
  const ref = useFeatureDialog(true, f.requestClose)
  // Only a press that both starts and ends on the backdrop closes, so a text
  // selection dragged out of the window doesn't dismiss it
  const pressed = useRef(false)
  const [times, setTimes] = f.times
  const again = Number(times) || 0 // repeats after the first time
  // On a phone the fixed strip is only the cover and title
  const phone = useMediaQuery('(max-width: 860px)')
  const choices = kinds.map(k => <Choice key={k.label} {...k} />)

  return createPortal(
    <div
      className="yf ef-back" ref={ref} style={{ ...themeVars(C), '--ef-shade': shade }}
      onPointerDown={e => { pressed.current = e.target === e.currentTarget }}
      onClick={e => { const own = pressed.current; pressed.current = false; if (own && e.target === e.currentTarget) f.requestClose() }}
    >
      <div className="cv-board ef" role="dialog" aria-modal="true" aria-labelledby={id('h')} tabIndex={-1} data-autofocus>
        <header>
          <div><h2 id={id('h')} className="cv-head">{entry ? 'Edit my entry' : 'Add to my list'}</h2></div>
          <button type="button" className="ef-x" onClick={f.requestClose} aria-label="Close"><Cross /></button>
        </header>

        <div className="ef-body">
          <aside className="ef-side">
            <div className="ef-cover">
              {f.coverSrc
                ? <img src={f.coverSrc} alt="" onError={() => { if (f.coverTyped) f.setCoverBroken(true) }} onLoad={() => f.setCoverBroken(false)} />
                : <Emblem size={34} color={C.textDim} strokeWidth={1.2} />}
            </div>
            <div className="ef-what">
              <p className="ef-title">{f.title}</p>
              {f.year && <p className="ef-year">{f.year}</p>}
              {!phone && choices}
            </div>
          </aside>

          <div className="ef-main">
            {f.signedOut && <div role="alert" className="ef-note is-bad"><span>You were signed out. Sign in again to save.</span><button type="button" className="cv-btn" onClick={f.signIn}>Sign in</button></div>}
            {f.notice && <div role="status" className="ef-note">{f.notice}</div>}

            {phone && kinds.length > 0 && <div className="ef-kinds">{choices}</div>}

            <section>
              <h3 id={id('status')}>Status</h3>
              <div className="ef-status" role="radiogroup" aria-labelledby={id('status')} onKeyDown={radioKeys}>
                {Object.entries(statuses).map(([s, { color, rune }]) => (
                  <button key={s} type="button" role="radio" aria-checked={form.status === s} style={{ '--sc': color }} onClick={() => f.setStatus(s)}><i aria-hidden="true">{rune}</i>{s}</button>
                ))}
              </div>
            </section>

            <div className="ef-pair">
              {f.counter && <section><h3 id={id('count')}>{kit.units}</h3><Progress counter={f.counter} kit={kit} season={season} labelId={id('count')} /></section>}
              <section><h3 id={id('score')}>My score</h3><ScorePicker value={form.rating} onChange={v => set('rating', v)} labelId={id('score')} /></section>
            </div>

            <section>
              <h3>When</h3>
              <div className="ef-when">
                <DateField id={id('from')} label="Started" value={form.dateStarted} onChange={v => f.setDate('dateStarted', v)} />
                <DateField id={id('to')} label="Finished" value={form.dateCompleted} onChange={v => f.setDate('dateCompleted', v)} />
                {!notStarted(form.status) && <div className="ef-field" role="group" aria-labelledby={id('again')}><span id={id('again')}>{kit.again}</span>
                  <div className="ef-count">
                    <button type="button" onClick={() => setTimes(again - 1)} disabled={again <= 0} aria-label="One less">−</button>
                    <output>{again + 1}</output>
                    <button type="button" onClick={() => setTimes(again + 1)} aria-label="One more">+</button>
                  </div>
                </div>}
              </div>
            </section>

            <section>
              <h3><label htmlFor={id('review')}>My thoughts</label></h3>
              <textarea id={id('review')} rows={3} value={form.review ?? ''} placeholder={kit.review} onChange={e => set('review', e.target.value)} />
            </section>

            <section><TagInput value={Array.isArray(form.customTags) ? form.customTags : []} onChange={v => set('customTags', v)} entries={f.tagEntries || []} /></section>

            <section>
              <h3>{kit.on}</h3>
              {(form.platforms || []).length > 0 && (
                <ul className="ef-plats">{form.platforms.map((p, i) => <li key={i}><b>{p.name}</b>{p.url && <span>{p.url}</span>}<button type="button" onClick={() => f.removePlat(i)} aria-label={`Remove ${p.name}`}><Cross /></button></li>)}</ul>
              )}
              <div className="ef-addplat">
                <input aria-label="Platform name" placeholder="Name, like Netflix" value={f.platName} onChange={e => f.setPlatName(e.target.value)} onKeyDown={enter(f.addPlat)} />
                <input aria-label="Platform URL" placeholder="Link (optional)" value={f.platUrl} onChange={e => f.setPlatUrl(e.target.value)} onKeyDown={enter(f.addPlat)} />
                <button type="button" className="cv-btn" onClick={f.addPlat}>Add</button>
              </div>
            </section>

            <section>
              <h3><label htmlFor={id('cover')}>Your own cover</label></h3>
              <input id={id('cover')} type="url" placeholder="Paste a picture link to use instead" value={f.coverOverride} onChange={e => { f.setCover(e.target.value); f.setCoverBroken(false) }} />
              {f.restoreCover && <button type="button" className="ef-link" onClick={f.restoreCover}>Use the original poster</button>}
            </section>
          </div>
        </div>

        <footer>
          {f.error && <p role="alert">{f.error}</p>}
          {entry && <button type="button" className={`cv-btn ef-del${f.confirmDelete ? ' is-sure' : ''}`} onClick={f.remove} disabled={f.deleting}>{f.deleting ? 'Deleting…' : f.confirmDelete ? 'Tap again to delete' : 'Delete'}</button>}
          <button type="button" className="cv-btn ef-cancel" onClick={f.requestClose}>Cancel</button>
          <button type="button" className="cv-btn is-main" onClick={f.save} disabled={f.saving || f.signedOut}>{f.saving ? 'Saving…' : entry ? 'Save changes' : 'Add to my list'}</button>
        </footer>
      </div>
    </div>,
    document.body,
  )
}
