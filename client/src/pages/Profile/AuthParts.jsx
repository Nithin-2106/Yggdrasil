// Form pieces the sign-in screens and Account share: fields, messages, the
// 6-digit code boxes, the password strength meter and Google's button.
import { useEffect, useRef, useState } from 'react'
import axios from 'axios'
import './AuthParts.css'

const Icon = {
  eye: <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z" /><circle cx="12" cy="12" r="3" /></svg>,
  eyeOff: <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 3l18 18" /><path d="M10.6 5.1A10.7 10.7 0 0 1 12 5c6.4 0 10 7 10 7a17 17 0 0 1-3.1 4M6.6 6.6A17 17 0 0 0 2 12s3.6 7 10 7a10 10 0 0 0 5.4-1.6" /><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2" /></svg>,
}

// ── Fields and messages ───────────────────────────────────────────────────────
export function Field({ id, label, invalid, hint, password, ...input }) {
  const [shown, setShown] = useState(false)
  return (
    <div className="yp-field">
      <label className="yp-label" htmlFor={id}>{label}</label>
      <div className="yp-control">
        <input
          id={id}
          className={`yp-input${password ? ' has-eye' : ''}`}
          aria-invalid={invalid || undefined}
          aria-describedby={hint ? `${id}-hint` : undefined}
          {...input}
          type={password ? (shown ? 'text' : 'password') : (input.type || 'text')}
        />
        {password && (
          <button
            type="button" className="yp-eye" onClick={() => setShown(s => !s)}
            aria-label={shown ? 'Hide password' : 'Show password'} aria-pressed={shown}
          >{shown ? Icon.eyeOff : Icon.eye}</button>
        )}
      </div>
      {hint && <p className="yp-hint" id={`${id}-hint`}>{hint}</p>}
    </div>
  )
}

/** A message under a form: `error` (read out at once), `ok` or `info`. */
export function Note({ kind = 'error', children }) {
  if (!children) return null
  return <p className={`yp-note is-${kind}`} role={kind === 'error' ? 'alert' : 'status'}>{children}</p>
}

export function SubmitButton({ busy, busyLabel, children, className = 'is-main', disabled }) {
  return (
    <button type="submit" className={`ip-btn ${className}`} disabled={busy || disabled} aria-busy={busy || undefined}>
      {busy ? busyLabel : children}
    </button>
  )
}

// ── Code boxes ────────────────────────────────────────────────────────────────
// One real input (so paste, SMS/email autofill and backspace all work
// natively) laid invisibly over six display boxes.
export function CodeInput({ id, value, onChange, onComplete, invalid, disabled, autoFocus }) {
  const inputRef = useRef(null)
  const [focused, setFocused] = useState(false)
  const digits = Array.from({ length: 6 }, (_, i) => value[i] || '')
  const active = Math.min(value.length, 5)

  // After a wrong code the boxes are cleared and re-enabled: put the cursor
  // back so the person can type again straight away.
  const wasDisabled = useRef(disabled)
  useEffect(() => {
    if (wasDisabled.current && !disabled && !value) inputRef.current?.focus()
    wasDisabled.current = disabled
  }, [disabled, value])

  const set = raw => {
    const v = raw.replace(/\D/g, '').slice(0, 6)
    onChange(v)
    if (v.length === 6 && v !== value) onComplete?.(v)
  }

  return (
    <div className={`yp-code${invalid ? ' is-invalid' : ''}${disabled ? ' is-disabled' : ''}`}>
      <input
        id={id}
        ref={inputRef}
        className="yp-code-input"
        value={value}
        onChange={e => set(e.target.value)}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        inputMode="numeric"
        autoComplete="one-time-code"
        pattern="[0-9]{6}"
        maxLength={6}
        disabled={disabled}
        autoFocus={autoFocus}
        aria-invalid={invalid || undefined}
        aria-label="6-digit code"
        spellCheck={false}
      />
      {digits.map((d, i) => (
        <span
          key={i}
          aria-hidden="true"
          className={`yp-code-box${d ? ' is-filled' : ''}${focused && i === active ? ' is-active' : ''}`}
        >{d}</span>
      ))}
    </div>
  )
}

// ── Password strength ─────────────────────────────────────────────────────────
const LEVELS = ['Too short', 'Weak', 'Fair', 'Good', 'Strong']

function passwordScore(pw) {
  if (pw.length < 8) return 0
  let s = 1
  if (pw.length >= 12) s++
  if (/[a-z]/.test(pw) && /[A-Z]/.test(pw)) s++
  if (/\d/.test(pw) && /[^A-Za-z0-9]/.test(pw)) s++
  else if (/\d/.test(pw) || /[^A-Za-z0-9]/.test(pw)) s += pw.length >= 10 ? 1 : 0
  return Math.min(s, 4)
}

export function StrengthMeter({ password }) {
  if (!password) return null
  const score = passwordScore(password)
  return (
    <div className="yp-strength" data-score={score} aria-live="polite">
      <div className="yp-strength-bars" aria-hidden="true">
        {[1, 2, 3, 4].map(n => <span key={n} className={n <= score ? 'is-on' : ''} />)}
      </div>
      <span className="yp-strength-label">Strength: {LEVELS[score]}</span>
    </div>
  )
}

// ── Google ────────────────────────────────────────────────────────────────────
let gsiPromise = null
function loadGoogleScript() {
  if (window.google?.accounts?.id) return Promise.resolve()
  gsiPromise ??= new Promise((resolve, reject) => {
    const s = document.createElement('script')
    s.src = 'https://accounts.google.com/gsi/client'
    s.async = true
    s.onload = () => resolve()
    s.onerror = () => { gsiPromise = null; s.remove(); reject(new Error('Google script failed')) }
    document.head.appendChild(s)
  })
  return gsiPromise
}

let configPromise = null
function getAuthConfig() {
  configPromise ??= axios.get('/api/auth/config', { timeout: 8000 })
    .then(r => r.data || {})
    .catch(() => { configPromise = null; return {} })
  return configPromise
}

/**
 * Google's own sign-in button, followed by an "or" divider. Renders nothing
 * when Google sign-in isn't configured or Google can't be reached, so the
 * email form simply stands alone.
 */
export function GoogleButton({ mode = 'signin', onCredential, disabled }) {
  const slotRef = useRef(null)
  const cbRef = useRef(onCredential)
  useEffect(() => { cbRef.current = onCredential })
  const [state, setState] = useState('loading') // loading | ready | off

  useEffect(() => {
    let alive = true
    getAuthConfig()
      .then(cfg => {
        if (!cfg.googleClientId) throw new Error('off')
        return loadGoogleScript().then(() => cfg.googleClientId)
      })
      .then(clientId => {
        if (!alive || !slotRef.current) return
        const g = window.google.accounts.id
        g.initialize({
          client_id: clientId,
          callback: r => r?.credential && cbRef.current?.(r.credential),
          ux_mode: 'popup',
          auto_select: false,
          cancel_on_tap_outside: true,
          context: mode === 'signup' ? 'signup' : 'signin',
          itp_support: true,
        })
        const width = Math.max(200, Math.min(400, Math.floor(slotRef.current.parentElement?.clientWidth || 320)))
        slotRef.current.replaceChildren()
        g.renderButton(slotRef.current, {
          type: 'standard',
          theme: 'filled_black',
          size: 'large',
          shape: 'rectangular',
          text: mode === 'signup' ? 'signup_with' : 'continue_with',
          logo_alignment: 'left',
          width,
        })
        setState('ready')
      })
      .catch(() => { if (alive) setState('off') })
    return () => { alive = false }
  }, [mode])

  if (state === 'off') return null
  return (
    <>
      <div className={`yp-google${disabled ? ' is-busy' : ''}`} aria-busy={state === 'loading' || undefined}>
        <div ref={slotRef} className="yp-google-slot" />
        {state === 'loading' && <div className="yp-google-ph" aria-hidden="true" />}
      </div>
      <div className="yp-or" role="separator"><span>or with email</span></div>
    </>
  )
}
