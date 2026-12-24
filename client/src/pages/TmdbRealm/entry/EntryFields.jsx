// Right of the form: status, origin and format, season, episodes, times
// watched, dates, rating, platforms, tags and review.
import { STATUSES, FORMATS } from '../entryShared'
import { TagInput } from '../../../components/Tags'
import { themeVars } from '../../../components/featureTheme'
import RatingSlider from './RatingSlider'
import Stepper from './Stepper'
import { radioKeys } from '../../../utils/radioKeys'
import { useRealm } from '../realmContext'
import { FONT } from '../fonts'

export default function EntryFields({ entry, fid, isCompact, notice, signedOut, signIn, styles }) {
  const { C, TYPE_COLOR, STATUS_CONFIG, TYPES, hasOrigin, rune, words } = useRealm()
  const {
    myList, isFilm, form, set, setEp, markCurrentTyped, seasonList, multiSeason, pickSeason, setStatus,
    platName, setPlatName, platUrl, setPlatUrl, addPlat, removePlat, error,
  } = entry
  const { inputStyle, focusProps, lbl, runeMark, pill, chip } = styles
  return (
    <div style={{ flex: 1, minWidth: isCompact ? 0 : 280, display: 'flex', flexDirection: 'column', gap: 20 }}>

      {signedOut && (
        <div role="alert" style={{
          display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10,
          padding: '10px 14px', borderRadius: 12,
          background: C.redSoft, border: `1px solid ${C.red}44`,
        }}>
          <span style={{ fontFamily: FONT.story, fontStyle: 'italic', fontSize: 16, color: C.text, minWidth: 0 }}>
            You were signed out — sign in again to save.
          </span>
          <button type="button" onClick={signIn} style={{
            fontFamily: FONT.display, fontSize: 10.5, fontWeight: 600, letterSpacing: '0.2em',
            color: C.bg, background: `linear-gradient(135deg, ${C.gold}, ${C.goldEnd})`, border: 'none',
            borderRadius: 999, padding: '0 20px', minHeight: 44, cursor: 'pointer', flexShrink: 0,
          }}>SIGN IN</button>
        </div>
      )}

      {notice && (
        <div role="status" style={{
          padding: '10px 14px', borderRadius: 12, fontFamily: FONT.story, fontStyle: 'italic', fontSize: 16,
          color: C.text, background: C.primarySoft, border: `1px solid ${C.borderPrimary}`,
        }}>{notice}</div>
      )}

      {/* Status as rune chips */}
      <div>
        <div id={fid('status')} style={lbl}>{runeMark('ᛊ')} Status</div>
        <div role="radiogroup" onKeyDown={radioKeys} aria-labelledby={fid('status')} style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
          {STATUSES.map(s => {
            const cfg = STATUS_CONFIG[s], on = form.status === s
            return (
              <button
                key={s} type="button" role="radio" aria-checked={on}
                onClick={() => setStatus(s)}
                style={{
                  display: 'inline-flex', alignItems: 'center', gap: 7,
                  minHeight: isCompact ? 44 : 38, padding: '0 14px', borderRadius: 999, cursor: 'pointer',
                  fontFamily: FONT.display, fontSize: 11, fontWeight: 600, letterSpacing: '0.08em',
                  color: on ? C.bg : cfg.color,
                  background: on ? cfg.color : `${cfg.color}10`,
                  border: `1px solid ${on ? cfg.color : cfg.color + '44'}`,
                  boxShadow: on ? `0 0 16px ${cfg.color}55` : 'none',
                  transition: 'all .2s',
                }}
              >
                <span aria-hidden="true" style={{ fontSize: 13 }}>{cfg.rune}</span>{s}
              </button>
            )
          })}
        </div>
      </div>

      {/* Origin (Midgard) and format: detected from TMDB, but correctable */}
      <div style={{ display: 'grid', gridTemplateColumns: isCompact || !hasOrigin ? '1fr' : 'auto 1fr', gap: isCompact ? 16 : 22 }}>
        {hasOrigin && <div>
          <div id={fid('type')} style={lbl}>{runeMark(rune)} Origin</div>
          <div role="radiogroup" onKeyDown={radioKeys} aria-labelledby={fid('type')} style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
            {TYPES.map(t => chip(t.label, TYPE_COLOR[t.key] || C.primary, form.type === t.key, () => set('type', t.key), t.key))}
          </div>
        </div>}
        <div>
          <div id={fid('format')} style={lbl}>{runeMark('ᚠ')} Format</div>
          <div role="radiogroup" onKeyDown={radioKeys} aria-labelledby={fid('format')} style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
            {FORMATS.map(f => chip(f, C.silver, form.format === f, () => set('format', f), f))}
          </div>
        </div>
      </div>

      {multiSeason && (
        <div>
          <div id={fid('season')} style={lbl}>{runeMark('ᚢ')} Season</div>
          {seasonList.length <= 10 ? (
            <div role="radiogroup" onKeyDown={radioKeys} aria-labelledby={fid('season')} style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
              {chip('Whole show', C.silver, !form.season?.current, () => pickSeason(null), 'all')}
              {seasonList.map(sn => chip(`S${sn.season_number}`, C.primary, form.season?.current === sn.season_number, () => pickSeason(sn.season_number), sn.season_number))}
            </div>
          ) : (
            <select
              aria-labelledby={fid('season')}
              value={form.season?.current ?? ''}
              onChange={e => pickSeason(e.target.value === '' ? null : Number(e.target.value))}
              {...focusProps('season')}
              style={{ ...inputStyle('season'), width: isCompact ? '100%' : 220 }}
            >
              <option value="">Whole show</option>
              {seasonList.map(sn => (
                <option key={sn.season_number} value={sn.season_number}>Season {sn.season_number} · {sn.episode_count} eps</option>
              ))}
            </select>
          )}
        </div>
      )}

      {!isFilm && (
      <div>
        <div id={fid('episodes')} style={lbl}>{runeMark('ᚹ')} Episodes{multiSeason && form.season?.current ? <span style={{ color: C.primary, letterSpacing: '0.12em' }}>· Season {form.season.current}</span> : null}</div>
        <div role="group" aria-labelledby={fid('episodes')} style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
          <input type="number" min="0" aria-label="Episodes watched" placeholder="Watched" value={form.episodes?.current ?? ''} onChange={(e) => { markCurrentTyped(); setEp('current', e.target.value) }} {...focusProps('epCurrent')} style={{ ...inputStyle('epCurrent'), width: 96, textAlign: 'center' }} />
          <span style={{ color: C.textDim, fontSize: 16 }}>/</span>
          <input type="number" min="0" aria-label="Total episodes" placeholder="Total" value={form.episodes?.total ?? ''} onChange={(e) => setEp('total', e.target.value)} {...focusProps('epTotal')} style={{ ...inputStyle('epTotal'), width: 96, textAlign: 'center' }} />
          {form.episodes?.total > 0 && (
            <button type="button" onClick={() => setEp('current', String(form.episodes.total))}
              aria-label={`Mark all ${form.episodes.total} episodes watched`}
              style={{ fontFamily: FONT.display, fontSize: 10, letterSpacing: '0.14em', color: C.primary, background: 'none', border: 'none', cursor: 'pointer', padding: '8px 4px', ...(isCompact ? { minHeight: 44, minWidth: 44 } : {}) }}>
              ALL
            </button>
          )}
        </div>
      </div>
      )}

      <div>
        <div id={fid('rewatch')} style={lbl}>{runeMark('ᚲ')} No. of Times Rewatched</div>
        <Stepper labelId={fid('rewatch')} value={form.rewatchCount} onChange={(v) => set('rewatchCount', v)} isCompact={isCompact} />
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: isCompact ? '1fr' : '1fr 1fr', gap: 12 }}>
        <div>
          <label htmlFor={fid('start')} style={lbl}>{runeMark('ᛞ')} Date Started</label>
          <input id={fid('start')} type="date" value={form.dateStarted?.split('T')[0] ?? ''} onChange={(e) => set('dateStarted', e.target.value || null)} {...focusProps('dateStart')} style={inputStyle('dateStart')} />
        </div>
        <div>
          <label htmlFor={fid('end')} style={lbl}>{runeMark('ᛞ')} Date Completed</label>
          <input id={fid('end')} type="date" value={form.dateCompleted?.split('T')[0] ?? ''} onChange={(e) => set('dateCompleted', e.target.value || null)} {...focusProps('dateEnd')} style={inputStyle('dateEnd')} />
        </div>
      </div>

      <div>
        <div style={lbl}>{runeMark('★')} My Rating</div>
        <RatingSlider value={form.rating} onChange={(v) => set('rating', v)} isCompact={isCompact} />
      </div>

      <div>
        <div style={lbl}>{runeMark('ᛚ')} Where to Watch</div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          {(form.platforms || []).map((p, i) => (
            <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '6px 8px 6px 14px', background: C.input, border: `1px solid ${C.borderPrimary}`, borderRadius: 10, minWidth: 0 }}>
              <span style={{ flex: 1, minWidth: 0, fontSize: 13, color: C.text, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{p.name}</span>
              {p.url && <span style={{ fontSize: 11, color: C.textDim, maxWidth: 140, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{p.url}</span>}
              <button type="button" aria-label={`Remove ${p.name}`} onClick={() => removePlat(i)} style={{ width: isCompact ? 44 : 30, height: isCompact ? 44 : 30, flexShrink: 0, background: 'none', border: 'none', color: C.red, cursor: 'pointer', fontSize: 16 }}>×</button>
            </div>
          ))}
          <div style={{ display: 'flex', gap: 6, flexWrap: isCompact ? 'wrap' : 'nowrap' }}>
            <input aria-label="Platform name" placeholder="Platform" value={platName} onChange={(e) => setPlatName(e.target.value)} onKeyDown={e => { if (e.key === 'Enter' && !e.nativeEvent.isComposing) { e.preventDefault(); addPlat() } }} {...focusProps('platName')} style={{ ...inputStyle('platName'), flex: 1, minWidth: 120 }} />
            <input aria-label="Platform URL" placeholder="URL (optional)" value={platUrl} onChange={(e) => setPlatUrl(e.target.value)} onKeyDown={e => { if (e.key === 'Enter' && !e.nativeEvent.isComposing) { e.preventDefault(); addPlat() } }} {...focusProps('platUrl')} style={{ ...inputStyle('platUrl'), flex: 2, minWidth: 160 }} />
            <button type="button" onClick={addPlat} style={{ ...pill(C.primary, false), width: isCompact ? '100%' : 'auto', padding: '0 16px', minHeight: 42 }}>+ Add</button>
          </div>
        </div>
      </div>

      {/* Tags and moods (customTags), suggested from the rest of the list */}
      <div className="yf" style={themeVars(C)}>
        <TagInput
          value={form.customTags || []}
          onChange={tags => set('customTags', tags)}
          entries={myList.entries}
        />
      </div>

      <div>
        <label htmlFor={fid('review')} style={lbl}>{runeMark('ᚾ')} Review / Notes</label>
        <textarea id={fid('review')} value={form.review} onChange={(e) => set('review', e.target.value)} {...focusProps('review')} placeholder={words.review} style={{ ...inputStyle('review'), resize: 'vertical', minHeight: 96, fontFamily: FONT.story, fontSize: 16, lineHeight: 1.55 }} />
      </div>

      {error && <div role="alert" style={{ fontSize: 13, color: C.red }}>{error}</div>}
    </div>
  )
}
