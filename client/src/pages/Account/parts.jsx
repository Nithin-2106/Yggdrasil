// Small pieces the parts of the Account page share.
import { useId, useState } from 'react'
import { radioKeys } from '../../utils/radioKeys'
import { Note } from '../Profile/AuthParts'
import { bringBack, fail } from './accountApi'

export function Submit({ busy, busyLabel, disabled, className = 'is-main', children }) {
  return <button type="submit" className={`ip-btn ${className}`} disabled={busy || disabled} aria-busy={busy || undefined}>{busy ? busyLabel : children}</button>
}

/** A setting that is on or off, with what it means under it. */
export function Setting({ label, on, onChange, disabled, children }) {
  const id = useId()
  return (
    <div className="ac-setting">
      <p><b id={id}>{label}</b><span>{children}</span></p>
      <button type="button" role="switch" aria-checked={on} aria-labelledby={id} className="ac-toggle" onClick={onChange} disabled={disabled}><span /></button>
    </div>
  )
}

/** One of a few, as tiles: [[key, name, a line about it]]. */
export function Tiles({ label, options, value, onChange, disabled }) {
  return (
    <div className="ac-tiles" role="radiogroup" aria-label={label} onKeyDown={radioKeys}>
      {options.map(([k, name, text]) => (
        <button key={k} type="button" role="radio" aria-checked={value === k} tabIndex={value === k ? 0 : -1} disabled={disabled} onClick={() => onChange(k)}>
          <b>{name}</b>{text && <small>{text}</small>}
        </button>
      ))}
    </div>
  )
}

const MODES = [
  ['missing', 'Add what’s missing', 'Brings back titles you no longer have. Everything else stays as it is.'],
  ['replace', 'Go back to it completely', 'Makes everything exactly as it was then, so titles added since are removed. How things are now is saved first, so you can undo this.'],
]

/** Asks how to bring a backup back, then does it. `getWhat` gives what to send. */
export function RestoreChoice({ label, getWhat, onCancel, onDone }) {
  const id = useId()
  const [mode, setMode] = useState('missing')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const go = async () => {
    setBusy(true); setError('')
    try {
      onDone(await bringBack(await getWhat(), mode))
    } catch (err) {
      setError(fail(err, 'Couldn’t bring it back. Nothing was changed.'))
      setBusy(false)
    }
  }
  return (
    <div className="ac-plan">
      <fieldset className="ac-choice" disabled={busy}>
        <legend>{label}</legend>
        {MODES.map(([k, name, text]) => (
          <label key={k}>
            <input type="radio" name={id} checked={mode === k} onChange={() => setMode(k)} />
            <span><b>{name}</b>{text}</span>
          </label>
        ))}
      </fieldset>
      <Note>{error}</Note>
      <div className="ac-acts">
        <button type="button" className="ip-btn is-main" onClick={go} disabled={busy}>{busy ? 'Bringing it back…' : 'Bring it back'}</button>
        <button type="button" className="ip-btn" onClick={onCancel} disabled={busy}>Cancel</button>
      </div>
    </div>
  )
}
