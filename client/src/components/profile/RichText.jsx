// A description's tokens (anilistText.js) as text: links stay inside the app,
// and a spoiler waits until it is asked for
import { useState } from 'react'
import { Link } from 'react-router-dom'

function Spoiler({ tokens }) {
  const [open, setOpen] = useState(false)
  if (!open) return <button type="button" className="pf-spoiler" onClick={() => setOpen(true)}>Show spoiler</button>
  return <span className="pf-spoiled"><RichText tokens={tokens} /></span>
}

export default function RichText({ tokens }) {
  return tokens.map((tok, i) => {
    if (tok.t === 'text') return <span key={i}>{tok.v}</span>
    if (tok.t === 'spoiler') return <Spoiler key={i} tokens={tok.c} />
    const inner = <RichText tokens={tok.c} />
    if (tok.t === 'b') return <strong key={i}>{inner}</strong>
    if (tok.t === 'i') return <em key={i}>{inner}</em>
    return tok.to ? <Link key={i} to={tok.to}>{inner}</Link> : <span key={i}>{inner}</span>
  })
}
