// Tags and moods: an input for the entry form and a compact line for rows
// and cards. Wrap them in an element with class "yf" and themeVars(C).
import { useId, useMemo, useState } from 'react'
import { addTag, normaliseTag, tagSuggestions, MAX_TAGS } from '../utils/tags'
import { I } from './FeatureIcons'
import './Features.css'

/**
 * value: string[]; onChange(next); entries: the realm's list (for your own
 * tags as suggestions). label is shown above the box.
 */
export function TagInput({ value, onChange, entries = [], label = 'Tags & moods', hint = 'Press Enter or comma to add. Try a mood like “cosy” or “cried”.' }) {
  const id = useId()
  const [text, setText] = useState('')
  const tags = useMemo(() => (Array.isArray(value) ? value.map(normaliseTag).filter(Boolean) : []), [value])
  const suggestions = useMemo(() => tagSuggestions(entries, tags, text).slice(0, 10), [entries, tags, text])
  const full = tags.length >= MAX_TAGS

  const commit = raw => {
    const parts = String(raw).split(',')
    let next = tags
    for (const p of parts) next = addTag(next, p)
    if (next !== tags) onChange(next)
    setText('')
  }
  const remove = t => onChange(tags.filter(x => x !== t))

  return (
    <div className="yf-tags">
      <label className="yf-tags-label" htmlFor={id}>{label}</label>
      <div className="yf-tags-box">
        {tags.map(t => (
          <span key={t} className="yf-tag">
            <span>{t}</span>
            <button type="button" onClick={() => remove(t)} aria-label={`Remove tag ${t}`}>{I.x}</button>
          </span>
        ))}
        <input
          id={id}
          className="yf-tags-input"
          value={text}
          maxLength={60}
          disabled={full}
          placeholder={full ? 'Tag limit reached' : tags.length ? 'Add another…' : 'Add a tag or mood…'}
          aria-describedby={`${id}-hint`}
          onChange={e => {
            const v = e.target.value
            if (v.includes(',')) commit(v)
            else setText(v)
          }}
          onKeyDown={e => {
            if (e.key === 'Enter') {
              if (text.trim()) { e.preventDefault(); commit(text) }
            } else if (e.key === 'Backspace' && !text && tags.length) {
              remove(tags[tags.length - 1])
            }
          }}
          onBlur={() => { if (text.trim()) commit(text) }}
        />
      </div>
      {suggestions.length > 0 && !full && (
        <div className="yf-tags-sugg" aria-label="Suggested tags">
          {/* Pressing one mustn't blur the field, which would add what's half-typed */}
          {suggestions.map(s => (
            <button key={s} type="button" onMouseDown={e => e.preventDefault()} onClick={() => commit(s)} aria-label={`Add tag ${s}`}>+ {s}</button>
          ))}
        </div>
      )}
      <p className="yf-tags-count" id={`${id}-hint`}>{hint}</p>
    </div>
  )
}

/** A compact line of tags. onTagClick(tag) makes them buttons (e.g. to filter). */
export function TagLine({ tags, max = 3, onTagClick }) {
  const list = (tags || []).map(normaliseTag).filter(Boolean)
  if (!list.length) return null
  const shown = list.slice(0, max)
  const more = list.length - shown.length
  return (
    <span className="yf yf-tagline">
      {shown.map(t => (onTagClick
        ? <button key={t} type="button" onClick={e => { e.stopPropagation(); onTagClick(t) }} title={`Show titles tagged ${t}`}>#{t}</button>
        : <span key={t}>#{t}</span>))}
      {more > 0 && <span className="is-more" title={list.slice(max).map(t => `#${t}`).join(' ')}>+{more}</span>}
    </span>
  )
}
