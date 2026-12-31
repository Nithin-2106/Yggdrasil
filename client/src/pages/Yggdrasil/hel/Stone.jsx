import { useEffect, useRef, useState } from 'react'
import { chooseWord, codeSent, forgetCode, forgotWord, resetWord, shutHel, speakWord } from '../../../utils/hel'

// One question at a time, so the stone is the same size for all of them.
const ASKS = {
  speak:  { ask: 'Who walks here?', does: 'Speak', secret: true },
  choose: { ask: 'Choose a word', hint: 'At least 6 characters', does: 'Go on', secret: true },
  again:  { ask: 'Say it again', does: 'Carve it', secret: true },
  code:   { ask: 'The code', hint: 'Sent to your email. It lasts 10 minutes.', does: 'Go on' },
}

/**
 * The stone's form. at: place(); first: no word has been chosen yet; slab: its
 * drawing; onOpen: the word was right (or new); onWrong(seconds): it wasn't,
 * and how long the stone stays silent now.
 */
export default function Stone({ at, first, state, slab, still, onOpen, onWrong, onLeave }) {
  const cv = useRef(null), input = useRef(null), alive = useRef(true)
  const [step, setStep] = useState(first ? 'choose' : 'speak')
  const [text, setText] = useState(''), [note, setNote] = useState(null), [busy, setBusy] = useState(false)
  const code = useRef(''), word = useRef('') // code: set while a forgotten word is being replaced
  const [tall] = useState(at.stone)
  const { ask, hint, does, secret } = ASKS[step]

  useEffect(() => {
    alive.current = true
    const s = slab(), c = cv.current
    c.width = s.width; c.height = s.height; c.getContext('2d').drawImage(s, 0, 0)
    // A phone's keyboard slides over the hall instead of squeezing it
    const keys = navigator.virtualKeyboard
    if (keys) keys.overlaysContent = true
    const t = setTimeout(() => input.current?.focus({ preventScroll: true }), still ? 0 : 900)
    return () => { alive.current = false; clearTimeout(t); if (keys) setTimeout(() => { keys.overlaysContent = false }, 600) }
  }, [slab, still])

  const go = (to, bad) => { setStep(to); setText(''); setNote(bad || null); input.current?.focus({ preventScroll: true }) }
  // Runs one request; what it refuses is told on the stone
  const run = async (what, refused) => {
    setBusy(true); setNote(null)
    try {
      await what()
      // Stepped back meanwhile: it stays shut
      if (!alive.current) { shutHel(); return false }
      setBusy(false)
      return true
    } catch (err) {
      if (!alive.current) return false
      setBusy(false)
      const status = err.response?.status, said = err.response?.data
      if (!status || status >= 500) setNote(said?.message && status === 503 ? said.message : 'The stone can’t hear you. Check your connection.')
      else if (!refused?.(status, said)) setNote(said?.message || 'Nothing answers.')
      return false
    }
  }
  const submit = async e => {
    e.preventDefault()
    if (busy || !text || state !== 'up') return
    const said = text
    if (step === 'speak') {
      const refused = (status, r) => { if (status !== 403 && !r?.wait) return false; setText(''); onWrong(r?.wait || 0); return true }
      if (await run(() => speakWord(said), refused)) onOpen()
    } else if (step === 'code') {
      if (!/^\d{6}$/.test(said.trim())) { setNote('It is 6 numbers'); return }
      code.current = said.trim(); go('choose')
    } else if (step === 'choose') {
      if (said.length < 6) { setNote('At least 6 characters'); return }
      if (new TextEncoder().encode(said).length > 72) { setNote('That is too long'); return }
      word.current = said; go('again')
    } else if (said !== word.current) go('choose', 'They were not the same. Choose again.')
    else {
      const wrongCode = (status, r) => { if (!code.current || status !== 400) return false; if (r?.expired) forgetCode(); go(r?.expired ? 'speak' : 'code', r?.message); code.current = ''; return true }
      if (await run(() => (code.current ? resetWord(code.current, said) : chooseWord(said)), wrongCode)) onOpen()
    }
  }
  const forgotten = async () => {
    if (busy) return
    // (one asked for a moment ago is on its way)
    const underway = (status, r) => { if (status !== 429 || !r?.retryAfter) return false; go('code'); return true }
    if (codeSent() || await run(forgotWord, underway)) go('code')
  }
  const again = async () => { if (!busy && await run(forgotWord)) go('code', 'A new code is on its way') }

  return (
    <div className="hel-pit" style={{ height: Math.max(at.base, tall + 6) }} onPointerDown={e => { if (e.target === e.currentTarget) onLeave() }}>
      <form className="hel-stone" data-state={state} style={{ height: tall }} onSubmit={submit} role="dialog" aria-label="The stone">
        <canvas ref={cv} aria-hidden="true" />
        <label htmlFor="hel-word">{ask}</label>
        <p id="hel-note" role="status" data-bad={!!note}>{busy ? '…' : note || hint}</p>
        <input
          id="hel-word" ref={input} key={secret ? 'word' : 'code'} type={secret ? 'password' : 'text'} inputMode={secret ? undefined : 'numeric'}
          value={text} onChange={e => setText(e.target.value)} onKeyDown={e => { if (e.repeat && e.key === ' ' && !text) e.preventDefault() }} maxLength={secret ? 72 : 7} readOnly={state !== 'up'}
          autoComplete="one-time-code" autoCapitalize="none" autoCorrect="off" spellCheck="false" enterKeyHint="go" aria-describedby="hel-note"
        />
        <button type="submit" disabled={!text || busy || state !== 'up'}>{does}</button>
        <div className="hel-ways">
          <button type="button" onClick={onLeave}>Step back</button>
          {step === 'speak' && <button type="button" onClick={forgotten}>Forgotten?</button>}
          {step === 'code' && <button type="button" onClick={again}>Send another</button>}
        </div>
      </form>
    </div>
  )
}
