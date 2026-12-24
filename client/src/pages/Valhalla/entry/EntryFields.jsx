// client/src/pages/Valhalla/entry/EntryFields.jsx
// The form's fields: status, chapters, re-reads, dates, rating, where to
// read, review and tags.
import { C, FONT } from '../theme'
import { STATUS_CONFIG } from '../entryStatus'
import { TagInput } from '../../../components/Tags'
import { themeVars } from '../../../components/featureTheme'
import { STATUSES } from './entryForm'
import { RatingSlider, Stepper } from './controls'
import { radioKeys } from '../../../utils/radioKeys'

export default function EntryFields({
  form, set, setCh, setStatus, platName, setPlatName, platUrl, setPlatUrl, addPlat, removePlat,
  listEntries, error, fid, lbl, runeMark, inputStyle, focusProps, pill, isCompact,
}) {
  return (
    <div style={{ flex: 1, minWidth: isCompact ? 0 : 280, display: 'flex', flexDirection: 'column', gap: 20 }}>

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

      <div>
        <div id={fid('chapters')} style={lbl}>{runeMark('ᚹ')} Chapters</div>
        <div style={{ fontSize: 13, color: C.textDim, fontFamily: FONT.story, fontStyle: 'italic', margin: '-2px 0 8px' }}>Half chapters are fine, like 45.5</div>
        <div role="group" aria-labelledby={fid('chapters')} style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
          <input type="number" min="0" step="0.5" inputMode="decimal" aria-label="Chapters read" placeholder="Read" value={form.chapters?.current ?? ''} onChange={(e) => setCh('current', e.target.value)} {...focusProps('chCurrent')} style={{ ...inputStyle('chCurrent'), width: 96, textAlign: 'center' }} />
          <span style={{ color: C.textDim, fontSize: 16 }}>/</span>
          <input type="number" min="0" step="1" inputMode="numeric" aria-label="Total chapters" placeholder="Total" value={form.chapters?.total ?? ''} onChange={(e) => setCh('total', e.target.value)} {...focusProps('chTotal')} style={{ ...inputStyle('chTotal'), width: 96, textAlign: 'center' }} />
          {form.chapters?.total > 0 && (
            <button type="button" onClick={() => setCh('current', String(form.chapters.total))}
              aria-label={`Mark all ${form.chapters.total} chapters read`}
              style={{ fontFamily: FONT.display, fontSize: 10, letterSpacing: '0.14em', color: C.primary, background: 'none', border: 'none', cursor: 'pointer', padding: '0 8px', minHeight: 44 }}>
              ALL
            </button>
          )}
        </div>
      </div>

      <div>
        <div id={fid('reread')} style={lbl}>{runeMark('ᚲ')} No. of Times Reread</div>
        <Stepper labelId={fid('reread')} value={form.rereadCount} onChange={(v) => set('rereadCount', v)} />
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
        <div style={lbl}>{runeMark('ᛚ')} Where to Read</div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          {(form.platforms || []).map((p, i) => (
            <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '6px 8px 6px 14px', background: C.input, border: `1px solid ${C.borderPrimary}`, borderRadius: 10, minWidth: 0 }}>
              <span style={{ flex: 1, minWidth: 0, fontSize: 13, color: C.text, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{p.name}</span>
              {p.url && <span style={{ fontSize: 11, color: C.textDim, maxWidth: 140, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{p.url}</span>}
              <button type="button" aria-label={`Remove ${p.name}`} onClick={() => removePlat(i)} style={{ width: 44, height: 44, flexShrink: 0, background: 'none', border: 'none', color: C.red, cursor: 'pointer', fontSize: 16 }}>×</button>
            </div>
          ))}
          <div style={{ display: 'flex', gap: 6, flexWrap: isCompact ? 'wrap' : 'nowrap' }}>
            <input aria-label="Platform name" placeholder="Platform" value={platName} onChange={(e) => setPlatName(e.target.value)} onKeyDown={e => { if (e.key === 'Enter' && !e.nativeEvent.isComposing) { e.preventDefault(); addPlat() } }} {...focusProps('platName')} style={{ ...inputStyle('platName'), flex: 1, minWidth: 120 }} />
            <input aria-label="Platform URL" placeholder="URL (optional)" value={platUrl} onChange={(e) => setPlatUrl(e.target.value)} onKeyDown={e => { if (e.key === 'Enter' && !e.nativeEvent.isComposing) { e.preventDefault(); addPlat() } }} {...focusProps('platUrl')} style={{ ...inputStyle('platUrl'), flex: 2, minWidth: 160 }} />
            <button type="button" onClick={addPlat} style={{ ...pill(C.primary, false), width: isCompact ? '100%' : 'auto', padding: '0 16px', minHeight: 42 }}>+ Add</button>
          </div>
        </div>
      </div>

      <div className="yf" style={themeVars(C)}>
        <TagInput
          value={Array.isArray(form.customTags) ? form.customTags : []}
          onChange={tags => set('customTags', tags)}
          entries={listEntries || []}
        />
      </div>

      <div>
        <label htmlFor={fid('review')} style={lbl}>{runeMark('ᚾ')} Review / Notes</label>
        <textarea id={fid('review')} value={form.review ?? ''} onChange={(e) => set('review', e.target.value)} {...focusProps('review')} placeholder="Your thoughts on this title…" style={{ ...inputStyle('review'), resize: 'vertical', minHeight: 96, fontFamily: FONT.story, fontSize: 16, lineHeight: 1.55 }} />
      </div>

      {error && <div role="alert" style={{ fontSize: 13, color: C.red }}>{error}</div>}
    </div>
  )
}
