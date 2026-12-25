// A character: portrait, names, facts, the description (spoilers hidden
// until asked for), the anime they appear in and their voice actors.
// ?page=Character&id=<AniList character id>
import { useState, useEffect, useMemo } from 'react'
import { usePageTitle } from '../../hooks/usePageTitle'
import { C, FONT } from './theme'
import { ElvenStar } from './ornaments'
import { ErrorNotice, InlineError, BusyNote } from './feedback'
import { fetchCharacter, fetchCharacterMedia } from './alfheimExtraQueries'
import { parseDescription, tidyDescription } from './anilistMarkdown'
import { ROLE_LABEL } from './extrasUtil'
import { shortDate } from '../../utils/releaseDates'
import { personTo } from './infoLink'
import { BackButton, SectionHead, Panel, MediaTile, PortraitTile, MoreButton, Tokens, Description, ImageFallback, EmptyLine } from './extrasUi'

export function ProfileSkeleton() {
  return (
    <div aria-hidden="true">
      <div className="alf-x-profile">
        <div className="alf-x-profile-img alf-x-shimmer" />
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div className="alf-x-shimmer" style={{ height: 40, width: '60%' }} />
          <div className="alf-x-shimmer" style={{ height: 18, width: '35%' }} />
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            {[1, 2, 3, 4].map(i => <div key={i} className="alf-x-shimmer" style={{ height: 62, width: 150 }} />)}
          </div>
          <div className="alf-x-shimmer" style={{ height: 120 }} />
        </div>
      </div>
    </div>
  )
}

export function NamesBlock({ name, native, alternative = [], spoilerNames = [] }) {
  const [showSpoilers, setShowSpoilers] = useState(false)
  const alts = alternative.filter(a => a && a !== name)
  return (
    <div className="alf-x-names" style={{ minWidth: 0 }}>
      <h2 style={{ fontFamily: FONT.display, fontSize: 'clamp(26px, 3.4vw, 44px)', fontWeight: 700, letterSpacing: '0.04em', color: C.text, margin: 0, lineHeight: 1.12, overflowWrap: 'anywhere', textShadow: `0 0 40px ${C.primary}22` }}>
        {name}
      </h2>
      {native && <div style={{ fontSize: 16, color: C.textMuted, marginTop: 8, letterSpacing: '0.06em' }} lang="ja">{native}</div>}
      {(alts.length > 0 || spoilerNames.length > 0) && (
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 14, alignItems: 'center' }}>
          <span style={{ fontSize: 'max(9.5px, var(--fs-min))', letterSpacing: 'min(0.26em, var(--ls-max))', color: C.textDim, fontFamily: FONT.display, textTransform: 'uppercase', marginRight: 4 }}>Also known as</span>
          {alts.map(a => (
            <span key={a} style={{ fontSize: 12, color: C.textMuted, padding: '3px 10px', borderRadius: 999, border: '1px solid rgba(255,255,255,0.1)', background: 'rgba(14,21,38,0.6)' }}>{a}</span>
          ))}
          {showSpoilers && spoilerNames.map(a => (
            <span key={`s-${a}`} style={{ fontSize: 12, color: C.red, padding: '3px 10px', borderRadius: 999, border: `1px solid ${C.red}44`, background: 'rgba(14,21,38,0.6)' }}>{a}</span>
          ))}
          {spoilerNames.length > 0 && (
            <button type="button" className="alf-x-spoiler" onClick={() => setShowSpoilers(s => !s)} aria-pressed={showSpoilers}>
              {showSpoilers ? 'Hide spoiler names' : `${spoilerNames.length} spoiler name${spoilerNames.length > 1 ? 's' : ''}`}
            </button>
          )}
        </div>
      )}
    </div>
  )
}

export function Facts({ rows }) {
  const shown = rows.filter(r => r && r.value != null && r.value !== '' && !(Array.isArray(r.value) && !r.value.length))
  if (!shown.length) return null
  return (
    <dl className="alf-x-facts">
      {shown.map(r => (
        <div key={r.label} className="alf-x-fact">
          <dt>{r.label}</dt>
          <dd>{Array.isArray(r.value) ? <Tokens tokens={r.value} /> : r.value}</dd>
        </div>
      ))}
    </dl>
  )
}

// Every voice actor of one language across the character's anime, once each
function voiceActors(items, lang) {
  const byId = new Map()
  for (const it of items) {
    for (const va of it[lang] || []) {
      if (!va?.id) continue
      const had = byId.get(va.id)
      if (had) { had.count++; continue }
      byId.set(va.id, { va, count: 1, first: it.media })
    }
  }
  return [...byId.values()].sort((a, b) => b.count - a.count)
}

export default function CharacterPage({ id, onBack }) {
  const validId = /^[1-9]\d*$/.test(id || '')
  const [state, setState] = useState({ status: validId ? 'loading' : 'invalid', data: null })
  const [reload, setReload] = useState(0)
  const [extra, setExtra] = useState({ items: [], page: 1, hasNext: false, loading: false, failed: false })
  const [lang, setLang] = useState('jp')

  useEffect(() => {
    if (!validId) return undefined
    let cancelled = false
    fetchCharacter(id)
      .then(data => {
        if (cancelled) return
        setState({ status: data.character ? 'ready' : 'missing', data })
        setExtra({ items: data.appearances.items, page: 1, hasNext: data.appearances.hasNext, loading: false, failed: false })
      })
      .catch(() => { if (!cancelled) setState({ status: 'error', data: null }) })
    return () => { cancelled = true }
  }, [id, validId, reload])

  const ch = state.data?.character
  usePageTitle(ch?.name?.full ? `${ch.name.full} · Alfheim` : 'Character · Alfheim')

  const desc = useMemo(() => parseDescription(ch?.description), [ch?.description])
  const descLength = useMemo(() => tidyDescription(ch?.description).length, [ch?.description])
  const vas = useMemo(() => voiceActors(extra.items, lang), [extra.items, lang])
  const hasEnglish = useMemo(() => extra.items.some(i => i.en?.length), [extra.items])

  const loadMore = () => {
    if (extra.loading) return
    const next = extra.page + 1
    setExtra(e => ({ ...e, loading: true, failed: false }))
    fetchCharacterMedia(id, next)
      .then(res => setExtra(e => {
        const seen = new Set(e.items.map(i => i.media.id))
        return { items: [...e.items, ...res.items.filter(i => !seen.has(i.media.id))], page: next, hasNext: res.hasNext, loading: false, failed: false }
      }))
      .catch(() => setExtra(e => ({ ...e, loading: false, failed: true })))
  }

  if (state.status === 'loading') return (<><BackButton onBack={onBack} /><BusyNote style={{ marginBottom: 16 }} /><ProfileSkeleton /></>)
  if (state.status !== 'ready') {
    return (
      <>
        <BackButton onBack={onBack} />
        <ErrorNotice
          message={state.status === 'error' ? 'This character couldn’t be loaded. The link may be wrong, or AniList may be busy.' : 'No such character — this link doesn’t point to one.'}
          onRetry={state.status === 'error' ? () => { setState({ status: 'loading', data: null }); setReload(r => r + 1) } : undefined}
        />
      </>
    )
  }

  const birthday = shortDate(ch.dateOfBirth)
  const facts = [
    { label: 'Favourites', value: ch.favourites ? ch.favourites.toLocaleString() : null },
    { label: 'Gender', value: ch.gender },
    { label: 'Age', value: ch.age },
    { label: 'Birthday', value: birthday },
    { label: 'Blood type', value: ch.bloodType },
    ...desc.facts.filter(f => !/^(age|gender|birthday|blood type)$/i.test(f.label)).map(f => ({ label: f.label, value: f.value })),
  ]
  const langLabel = lang === 'jp' ? 'Japanese' : 'English'

  return (
    <div style={{ animation: 'fadeIn .45s ease', minWidth: 0 }}>
      <BackButton onBack={onBack} />

      <div className="alf-x-profile" style={{ marginBottom: 52 }}>
        <div className="alf-x-profile-img">
          {ch.image?.large ? <img src={ch.image.large} alt={ch.name?.full || 'Character'} /> : <ImageFallback size={44} />}
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 22, minWidth: 0 }}>
          <NamesBlock name={ch.name?.full} native={ch.name?.native} alternative={ch.name?.alternative || []} spoilerNames={(ch.name?.alternativeSpoiler || []).filter(Boolean)} />
          <Facts rows={facts} />
        </div>
      </div>

      {desc.body.length > 0 && (
        <section className="alf-section" style={{ marginBottom: 52 }}>
          <SectionHead title="About" rune="ᛊ" />
          <Panel><Description tokens={desc.body} length={descLength} /></Panel>
        </section>
      )}

      <section className="alf-section" style={{ marginBottom: 52 }} aria-labelledby="alf-ch-va">
        <SectionHead
          id="alf-ch-va" title="Voice actors" rune="ᚨ" count={vas.length}
          right={hasEnglish && (
            <div className="alf-x-seg" role="group" aria-label="Voice actor language">
              <button type="button" aria-pressed={lang === 'jp'} onClick={() => setLang('jp')}>Japanese</button>
              <button type="button" aria-pressed={lang === 'en'} onClick={() => setLang('en')}>English</button>
            </div>
          )}
        />
        {vas.length ? (
          <div className="alf-x-grid">
            {vas.map(({ va, count, first }) => (
              <PortraitTile
                key={va.id}
                to={personTo(va.id)}
                image={va.image?.large || va.image?.medium}
                name={va.name?.full}
                sub={count > 1 ? `${count} titles` : (first?.title?.english || first?.title?.romaji)}
              />
            ))}
          </div>
        ) : <EmptyLine>No {langLabel} voice actor is listed.</EmptyLine>}
      </section>

      <section className="alf-section" style={{ marginBottom: 40 }} aria-labelledby="alf-ch-media">
        <SectionHead id="alf-ch-media" title="Anime appearances" rune="ᚹ" count={extra.items.length} />
        {extra.items.length ? (
          <div className="alf-x-grid">
            {extra.items.map(({ media, role }) => (
              <MediaTile key={media.id} media={media} width="100%" badge={ROLE_LABEL[role] || null} badgeColor={role === 'MAIN' ? C.gold : C.primary} />
            ))}
          </div>
        ) : <EmptyLine>No anime appearances are listed.</EmptyLine>}
        {extra.failed && <InlineError message="Couldn’t load more appearances." onRetry={loadMore} style={{ marginTop: 18 }} />}
        {extra.hasNext && !extra.failed && <MoreButton onClick={loadMore} loading={extra.loading} />}
      </section>

      <div aria-hidden="true" style={{ display: 'flex', justifyContent: 'center', opacity: 0.4 }}>
        <ElvenStar size={22} color={C.gold} strokeWidth={1.2} />
      </div>
    </div>
  )
}
