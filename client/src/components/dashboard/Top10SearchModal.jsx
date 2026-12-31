// The picker that fills a Top 10 slot: search as you type, choose a result,
// and it is saved straight away. Titles already elsewhere in the Top 10 are
// shown but can't be picked. What is searched, how a result looks and what
// is saved come from the realm's adapter (see Top10Board.jsx).
import { useState, useEffect, useRef, useCallback } from 'react'
import axios from 'axios'
import { useDashTheme } from './dashTheme'
import { clickable } from './dashKit'
import { useDialog } from '../useDialog'
import { slotSeen } from './top10Model'

export default function Top10SearchModal({ adapter, position, was, region, existingIds, onClose, onSaved, onFailed, isCompact }) {
  const { C, FONT, Filigree, RuneStone, prefix, overlay, searchEnd } = useDashTheme()
  const { labels, ResultCover, SearchBusy, SearchError } = adapter
  const [query,   setQuery]   = useState('')
  const [results, setResults] = useState([])
  const [loading, setLoading] = useState(false)
  const [saving,  setSaving]  = useState(false)
  const [error,   setError]   = useState('')
  const [focused, setFocused] = useState(false)
  const [failed,  setFailed]  = useState(false)
  // The query the shown results (or failure) belong to. While the next one
  // is still in its debounce, "No results" waits instead of flashing.
  const [answered, setAnswered] = useState('')
  const inputRef  = useRef(null)
  const requestId = useRef(0)

  const runSearch = useCallback(async (q) => {
    const id = ++requestId.current
    if (!q.trim()) { setResults([]); setLoading(false); setFailed(false); setAnswered(''); return }
    setLoading(true)
    setFailed(false)
    try {
      const res = await adapter.search(q, region)
      if (id !== requestId.current) return
      setResults(res.slice(0, 12))
      setAnswered(q.trim())
    } catch {
      // The service unreachable: say so (with Retry) instead of "No results"
      if (id !== requestId.current) return
      setResults([])
      setFailed(true)
      setAnswered(q.trim())
    } finally {
      if (id === requestId.current) setLoading(false)
    }
  }, [adapter, region])

  // Debounced search-as-you-type; Enter / the button trigger it instantly.
  const waiting = useRef(0)
  useEffect(() => {
    waiting.current = setTimeout(() => runSearch(query), 350)
    return () => clearTimeout(waiting.current)
  }, [query, runSearch])
  const searchNow = () => { clearTimeout(waiting.current); runSearch(query) }

  // Focus starts in the search field and returns to what opened the picker;
  // Escape closes; Tab stays inside; the page behind doesn't scroll
  const close = useCallback(() => onClose(position), [onClose, position])
  const dialogRef = useDialog(close, inputRef)
  // Closed while saving: the board says how it went
  const open = useRef(true)
  useEffect(() => { open.current = true; return () => { open.current = false } }, [])

  const select = async (item) => {
    if (saving || existingIds.includes(adapter.resultId(item))) return
    setSaving(true); setError('')
    try {
      const body = adapter.itemBody(item, position, region)
      const res = await axios.put(slotSeen(adapter.api.slot(region, position), was), body)
      onSaved(res?.data, body, position)
      close()
    } catch (err) {
      console.error('Top10 save error:', err)
      const message = err.response?.data?.message || 'Could not save this pick. Try again.'
      // Changed on another device: back to the board, which shows the list as it is now
      if (err.response?.status === 409) { onSaved(err.response.data); onFailed(message); close(); return }
      if (open.current) setError(message)
      else onFailed(message)
    } finally {
      setSaving(false)
    }
  }

  const sidePad = isCompact ? 18 : 24
  const shown = query.trim() && answered === query.trim()
  const subtitle = labels.subtitle?.(region)

  return (
    <div
      onClick={e => e.target === e.currentTarget && close()}
      style={{
        position: 'fixed', inset: 0, zIndex: 600,
        background: overlay,
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        padding: isCompact ? 12 : 24,
      }}
    >
      <div ref={dialogRef} tabIndex={-1} role="dialog" aria-modal="true" aria-label={labels.dialog(position, region)} style={{
        outline: 'none',
        background: `linear-gradient(180deg, ${C.surfaceHover}, ${C.surface} 30%)`,
        border: `1px solid ${C.borderGold}`, borderRadius: 18,
        width: '100%', maxWidth: 620, maxHeight: '85vh', overflowY: 'auto',
        position: 'relative', boxShadow: `0 30px 90px rgba(0,0,0,0.8), 0 0 60px ${C.gold}14`,
        animation: `${prefix}-rise .35s cubic-bezier(.16,1,.3,1)`,
      }}>
        <Filigree color={C.gold} size={14} opacity={0.6} />

        <div style={{
          padding: isCompact ? '16px 18px 12px' : '18px 24px 14px',
          borderBottom: `1px solid ${C.borderGold}`,
          display: 'flex', alignItems: 'center', justifyContent: 'space-between',
          ...(subtitle && { gap: 10 }),
          position: 'sticky', top: 0, background: C.surfaceHover, zIndex: 10,
        }}>
          {subtitle ? (
            // The slot, and under it what this Top 10 may hold
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
              <RuneStone rune={String(position)} color={C.gold} size={26} />
              <div style={{ display: 'flex', flexDirection: 'column', gap: 4, minWidth: 0 }}>
                <span style={{ fontFamily: FONT.display, fontSize: 'max(12px, var(--fs-min))', fontWeight: 700, letterSpacing: 'min(0.26em, var(--ls-max))', color: C.gold, whiteSpace: 'nowrap' }}>
                  SELECT FOR SLOT {position}
                </span>
                <span style={{ fontFamily: FONT.display, fontSize: 'max(9px, var(--fs-badge))', fontWeight: 600, letterSpacing: 'min(0.16em, var(--ls-max))', color: subtitle.color, textTransform: 'uppercase' }}>
                  {subtitle.text}
                </span>
              </div>
            </div>
          ) : (
            <span style={{ display: 'flex', alignItems: 'center', gap: 10, fontFamily: FONT.display, fontSize: 'max(12px, var(--fs-min))', fontWeight: 700, letterSpacing: 'min(0.26em, var(--ls-max))', color: C.gold }}>
              <RuneStone rune={String(position)} color={C.gold} size={26} />
              SELECT FOR SLOT {position}
            </span>
          )}
          <button
            onClick={close} aria-label="Close"
            style={{ width: 44, height: 44, flexShrink: 0, borderRadius: '50%', background: 'rgba(255,255,255,0.04)', border: `1px solid rgba(255,255,255,0.08)`, color: C.textMuted, fontSize: 18, cursor: 'pointer', lineHeight: 1 }}
          >×</button>
        </div>

        <div style={{ padding: isCompact ? '16px 18px 14px' : '20px 24px 16px', display: 'flex', gap: 10 }}>
          <div style={{ flex: 1, minWidth: 0, position: 'relative' }}>
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke={focused ? C.primary : C.textMuted} strokeWidth="1.8" strokeLinecap="round" aria-hidden="true"
              style={{ position: 'absolute', left: 14, top: '50%', transform: 'translateY(-50%)', pointerEvents: 'none' }}>
              <circle cx="10.5" cy="10.5" r="6.5" /><path d="M15.5 15.5L21 21" />
            </svg>
            <input
              ref={inputRef}
              value={query}
              aria-label={labels.inputLabel(region)}
              onChange={e => setQuery(e.target.value)}
              onKeyDown={e => { if (e.key === 'Enter' && !e.nativeEvent.isComposing) searchNow() }}
              onFocus={() => setFocused(true)}
              onBlur={() => setFocused(false)}
              placeholder={labels.placeholder(region)}
              style={{
                width: '100%', height: 44, padding: `0 ${isCompact ? 46 : 36}px 0 40px`, borderRadius: 999,
                background: C.input,
                border: `1px solid ${focused ? C.primary + '88' : C.borderPrimary}`,
                color: C.text, fontSize: isCompact ? 16 : 14, // (iOS zooms into anything smaller)
                fontFamily: 'inherit',
                outline: 'none', boxSizing: 'border-box', transition: 'border-color .2s',
                textOverflow: 'ellipsis',
              }}
            />
            {query && (
              <button
                onClick={() => setQuery('')}
                aria-label="Clear search"
                style={{ position: 'absolute', right: isCompact ? 0 : 8, top: '50%', transform: 'translateY(-50%)', width: isCompact ? 44 : 28, height: isCompact ? 44 : 28, padding: 0, background: 'none', border: 'none', color: C.textMuted, fontSize: 16, cursor: 'pointer' }}
              >×</button>
            )}
          </div>
          <button
            onClick={searchNow} disabled={loading || saving}
            style={{
              fontFamily: FONT.display, fontSize: 'max(11px, var(--fs-min))', fontWeight: 600, letterSpacing: 'min(0.16em, var(--ls-max))',
              color: C.bg, background: `linear-gradient(135deg, ${C.primary}, ${searchEnd})`,
              border: 'none', borderRadius: 999, padding: '0 20px', minHeight: 44,
              cursor: loading || saving ? 'wait' : 'pointer', opacity: loading || saving ? 0.6 : 1,
              whiteSpace: 'nowrap',
            }}
          >{loading ? labels.searching : saving ? 'Saving…' : 'Search'}</button>
        </div>

        {error && <div role="alert" style={{ padding: '0 24px 12px', color: C.red, fontSize: 13 }}>{error}</div>}

        {SearchBusy && <SearchBusy loading={loading} sidePad={sidePad} />}

        {!loading && failed && shown && (
          <SearchError onRetry={searchNow} sidePad={sidePad} isCompact={isCompact} />
        )}

        {!loading && !failed && shown && results.length === 0 && (
          <div style={{ padding: '0 24px 28px', textAlign: 'center', color: C.textMuted, fontSize: 16, fontFamily: FONT.story, fontStyle: 'italic' }}>
            {labels.noResults(query, region)}
          </div>
        )}

        <div style={{
          padding: `0 ${sidePad}px 24px`,
          display: 'grid', gridTemplateColumns: `repeat(auto-fill, minmax(${isCompact ? 92 : 110}px, 1fr))`, gap: 12,
        }}>
          {results.map(item => {
            const tone = adapter.resultTone(item, C)
            const dup  = existingIds.includes(adapter.resultId(item))
            return (
              <div
                key={adapter.resultId(item)}
                {...clickable(() => select(item), !dup)}
                aria-disabled={dup || undefined}
                style={{ cursor: dup || saving ? 'not-allowed' : 'pointer', opacity: saving && !dup ? 0.6 : 1, borderRadius: 10 }}
              >
                <div
                  style={{
                    height: 150, background: C.bg, borderRadius: 10,
                    border: `1px solid ${C.borderPrimary}`, overflow: 'hidden', position: 'relative',
                    transition: 'border-color .2s',
                    filter: dup ? 'grayscale(0.6) brightness(0.5)' : 'none',
                  }}
                  onMouseEnter={e => { if (!saving && !dup) e.currentTarget.style.borderColor = tone }}
                  onMouseLeave={e => { e.currentTarget.style.borderColor = C.borderPrimary }}
                >
                  <ResultCover item={item} isCompact={isCompact} />
                  {dup && (
                    <div style={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center' }}>
                      <span style={{ fontFamily: FONT.display, fontSize: 'max(9px, var(--fs-badge))', letterSpacing: 'min(0.12em, var(--ls-max))', color: C.gold, border: `1px solid ${C.gold}66`, padding: '3px 8px', borderRadius: 999, background: C.veil }}>IN TOP 10</span>
                    </div>
                  )}
                </div>
                <div style={{
                  marginTop: 6, fontSize: 'max(11.5px, var(--fs-min))',
                  color: dup ? C.textDim : C.textMuted, lineHeight: 1.3,
                  overflow: 'hidden', display: '-webkit-box',
                  WebkitLineClamp: 2, WebkitBoxOrient: 'vertical',
                }}>{adapter.resultTitle(item)}</div>
              </div>
            )
          })}
        </div>
      </div>
    </div>
  )
}
