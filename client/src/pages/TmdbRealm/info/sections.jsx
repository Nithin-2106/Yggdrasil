// The Info page's simpler sections: the user's review, the synopsis, the
// cast and the image galleries.
import { useState } from 'react'
import { SectionDivider, Panel } from './ui'
import { CastCard } from './People'
import ImageGrid from './ImageGrid'
import { useRealm } from '../realmContext'
import { FONT } from '../fonts'

export function ReviewSection({ review, isCompact, sectionStyle }) {
  const { C } = useRealm()
  return (
    <section className="mid-section" style={sectionStyle}>
      <SectionDivider title="My Review" rune="ᚾ" />
      <Panel style={{ padding: isCompact ? '22px 22px' : '28px 34px' }}>
        <span aria-hidden="true" style={{ position: 'absolute', top: -6, left: 18, fontFamily: FONT.story, fontSize: 70, lineHeight: 1, color: C.gold, opacity: .35 }}>“</span>
        <p style={{ fontSize: 18, color: C.text, lineHeight: 1.7, margin: 0, fontStyle: 'italic', fontFamily: FONT.story, whiteSpace: 'pre-line', overflowWrap: 'anywhere' }}>
          {review}
        </p>
      </Panel>
    </section>
  )
}

// The English overview, or the original-language one when TMDB has no
// English text; a long one folds after seven lines.
export function SynopsisSection({ data, origSynopsis, isCompact, sectionStyle }) {
  const { C } = useRealm()
  const { statLabel } = useRealm().styles
  const [synopsisOpen, setSynopsisOpen] = useState(false)
  const enSynopsis   = (data.overview || '').trim()
  const synopsis     = enSynopsis || origSynopsis?.text || ''
  const synopsisLang = !enSynopsis && origSynopsis ? origSynopsis.lang : undefined
  const longSynopsis = synopsis.length > 700
  if (!synopsis) return null
  return (
    <section className="mid-section" style={sectionStyle}>
      <SectionDivider title="Synopsis" rune="ᛊ" />
      <Panel style={{ padding: isCompact ? '22px 22px' : '28px 34px' }}>
        {synopsisLang && (
          <div style={{ ...statLabel, color: C.textDim, letterSpacing: '0.2em', marginBottom: 12 }}>
            Original-language synopsis
          </div>
        )}
        <p lang={synopsisLang} style={{
          fontSize: 15.5, color: C.textMuted, lineHeight: 1.9, margin: 0, whiteSpace: 'pre-line', maxWidth: '78ch', overflowWrap: 'anywhere',
          ...(longSynopsis && !synopsisOpen ? { display: '-webkit-box', WebkitLineClamp: 7, WebkitBoxOrient: 'vertical', overflow: 'hidden' } : {}),
        }}>
          {synopsis}
        </p>
        {longSynopsis && (
          <button type="button" onClick={() => setSynopsisOpen(o => !o)} aria-expanded={synopsisOpen}
            style={{ marginTop: 14, fontFamily: FONT.display, fontSize: 10.5, fontWeight: 600, letterSpacing: '0.2em', color: C.gold, background: 'none', border: 'none', cursor: 'pointer', padding: '6px 0', ...(isCompact ? { minHeight: 44 } : {}) }}>
            {synopsisOpen ? 'SHOW LESS ▲' : 'READ THE FULL SAGA ▼'}
          </button>
        )}
      </Panel>
    </section>
  )
}

export function CastSection({ cast, isCompact, sectionStyle }) {
  const { C } = useRealm()
  const [showAllCast, setShowAllCast] = useState(false)
  const gridCols = `repeat(auto-fill, minmax(${isCompact ? 96 : 112}px, 1fr))`
  return (
    <section className="mid-section" style={sectionStyle}>
      <SectionDivider title="Cast" rune="ᛈ" right={`${cast.length} members`} />
      <div style={{ display: 'grid', gridTemplateColumns: gridCols, gap: '18px 14px' }}>
        {(showAllCast ? cast : cast.slice(0, 12)).map((p, i) => <CastCard key={`${p.id}-${i}`} person={p} />)}
      </div>
      {cast.length > 12 && (
        <button
          type="button"
          onClick={() => setShowAllCast((s) => !s)}
          aria-expanded={showAllCast}
          style={{ marginTop: 24, fontFamily: FONT.display, fontSize: 11, fontWeight: 600, letterSpacing: '0.2em', color: C.primary, background: C.primarySoft, border: `1px solid ${C.primary}44`, borderRadius: 999, padding: '0 26px', minHeight: 42, cursor: 'pointer', transition: 'all .2s' }}
          onMouseEnter={(e) => { e.currentTarget.style.borderColor = C.primary }}
          onMouseLeave={(e) => { e.currentTarget.style.borderColor = C.primary + '44' }}
        >{showAllCast ? '▲ Show Less' : `▼ Show All ${cast.length} Cast Members`}</button>
      )}
    </section>
  )
}

export function ImagesSection({ backdrops, posters, isCompact, sectionStyle, subLabel }) {
  const { C } = useRealm()
  return (
    <section className="mid-section" style={sectionStyle}>
      <SectionDivider title="Images" rune="ᛒ" right={`${backdrops.length + posters.length} total`} />
      <div style={{ display: 'flex', flexDirection: 'column', gap: 36 }}>
        {backdrops.length > 0 && (
          <div>
            <div style={subLabel}>
              <span aria-hidden="true" style={{ color: C.gold }}>ᛒ</span>Backdrops
              <span style={{ color: C.primary, letterSpacing: '0.1em' }}>({backdrops.length})</span>
            </div>
            <ImageGrid images={backdrops} type="backdrop" isCompact={isCompact} />
          </div>
        )}
        {posters.length > 0 && (
          <div>
            <div style={subLabel}>
              <span aria-hidden="true" style={{ color: C.gold }}>ᛒ</span>Posters
              <span style={{ color: C.primary, letterSpacing: '0.1em' }}>({posters.length})</span>
            </div>
            <ImageGrid images={posters} type="poster" isCompact={isCompact} />
          </div>
        )}
      </div>
    </section>
  )
}
