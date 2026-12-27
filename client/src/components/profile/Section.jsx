// A section of a character's or person's page under its carved heading
import { useId } from 'react'

export default function Section({ look: { C, RuneStone, KnotRule }, title, rune, count, right, children, ref }) {
  const id = useId()
  return (
    <section className="nf-section" aria-labelledby={id} ref={ref}>
      <div className="nf-h">
        <RuneStone rune={rune} color={C.gold} size={30} />
        <h3 id={id}>{title}</h3>
        {count ? <span className="nf-count">{count}</span> : null}
        {right && <span className="nf-right">{right}</span>}
      </div>
      <KnotRule color={C.gold} style={{ margin: '12px 0 22px' }} />
      {children}
    </section>
  )
}
