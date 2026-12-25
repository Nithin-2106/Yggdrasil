// A person (staff member or voice actor): photo, names, facts, description,
// their anime staff roles and the characters they voiced, each list with
// its own "Show more". ?page=Person&id=<AniList staff id>
import { useState, useEffect, useMemo } from 'react'
import { Link } from 'react-router-dom'
import { usePageTitle } from '../../hooks/usePageTitle'
import { C, FONT } from './theme'
import { ElvenStar } from './ornaments'
import { ErrorNotice, InlineError, BusyNote } from './feedback'
import { fetchPerson, fetchPersonRoles, fetchPersonVoiced } from './alfheimExtraQueries'
import { parseDescription, tidyDescription } from './anilistMarkdown'
import { titleOf, ROLE_LABEL } from './extrasUtil'
import { shortDate } from '../../utils/releaseDates'
import { characterTo, infoTo } from './infoLink'
import { BackButton, SectionHead, Panel, MediaTile, MoreButton, Description, ImageFallback, EmptyLine } from './extrasUi'
import { ProfileSkeleton, NamesBlock, Facts } from './CharacterPage'

const fresh = list => ({ items: list.items, page: 1, hasNext: list.hasNext, loading: false, failed: false })

function usePaged(fetchPage, id) {
  const [st, setSt] = useState({ items: [], page: 1, hasNext: false, loading: false, failed: false })
  const more = keyOf => {
    if (st.loading) return
    const next = st.page + 1
    setSt(s => ({ ...s, loading: true, failed: false }))
    fetchPage(id, next)
      .then(res => setSt(s => {
        // A title's roles can be split over two pages: join them on one tile
        const items = new Map(s.items.map(i => [keyOf(i), i]))
        for (const i of res.items) {
          const had = items.get(keyOf(i))
          if (!had) items.set(keyOf(i), i)
          else if (had.roles && i.roles) items.set(keyOf(i), { ...had, roles: [...new Set([...had.roles, ...i.roles])] })
        }
        return { items: [...items.values()], page: next, hasNext: res.hasNext, loading: false, failed: false }
      }))
      .catch(() => setSt(s => ({ ...s, loading: false, failed: true })))
  }
  return [st, setSt, more]
}

// One character a person voiced: portrait link + the anime it's from
function VoicedTile({ item }) {
  const { character: ch, media, role } = item
  return (
    <div style={{ minWidth: 0 }}>
      <Link to={characterTo(ch.id)} className="alf-x-tile" style={{ width: '100%' }}>
        <div className="alf-x-tile-art" style={{ aspectRatio: '3 / 4' }}>
          {ch.image?.large || ch.image?.medium ? <img src={ch.image.large || ch.image.medium} alt="" loading="lazy" /> : <ImageFallback />}
          {role && <span className="alf-x-badge" style={{ bottom: 7, left: 7, color: role === 'MAIN' ? C.gold : C.primary, border: `1px solid ${role === 'MAIN' ? C.gold : C.primary}66` }}>{ROLE_LABEL[role] || role}</span>}
        </div>
        <div className="alf-x-tile-title">{ch.name?.full}</div>
      </Link>
      <Link to={infoTo(media.id)} className="alf-x-tile-sub" style={{ display: 'flex', alignItems: 'center', gap: 6, color: C.primary, textDecoration: 'none', fontFamily: FONT.story, fontStyle: 'italic', fontSize: 13, letterSpacing: 0, minHeight: 24, position: 'relative' }}>
        <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', minWidth: 0 }}>{titleOf(media)}</span>
      </Link>
    </div>
  )
}

export default function PersonPage({ id, onBack }) {
  const validId = /^[1-9]\d*$/.test(id || '')
  const [state, setState] = useState({ status: validId ? 'loading' : 'invalid', person: null })
  const [reload, setReload] = useState(0)
  const [roles, setRoles, moreRoles] = usePaged(fetchPersonRoles, id)
  const [voiced, setVoiced, moreVoiced] = usePaged(fetchPersonVoiced, id)

  useEffect(() => {
    if (!validId) return undefined
    let cancelled = false
    fetchPerson(id)
      .then(data => {
        if (cancelled) return
        setState({ status: data.person ? 'ready' : 'missing', person: data.person })
        setRoles(fresh(data.roles))
        setVoiced(fresh(data.voiced))
      })
      .catch(() => { if (!cancelled) setState({ status: 'error', person: null }) })
    return () => { cancelled = true }
  }, [id, validId, reload, setRoles, setVoiced])

  const p = state.person
  usePageTitle(p?.name?.full ? `${p.name.full} · Alfheim` : 'Person · Alfheim')
  const desc = useMemo(() => parseDescription(p?.description), [p?.description])
  const descLength = useMemo(() => tidyDescription(p?.description).length, [p?.description])

  if (state.status === 'loading') return (<><BackButton onBack={onBack} /><BusyNote style={{ marginBottom: 16 }} /><ProfileSkeleton /></>)
  if (state.status !== 'ready') {
    return (
      <>
        <BackButton onBack={onBack} />
        <ErrorNotice
          message={state.status === 'error' ? 'This person couldn’t be loaded. The link may be wrong, or AniList may be busy.' : 'No such person — this link doesn’t point to one.'}
          onRetry={state.status === 'error' ? () => { setState({ status: 'loading', person: null }); setReload(r => r + 1) } : undefined}
        />
      </>
    )
  }

  const years = p.yearsActive || []
  const active = years[0] ? `${years[0]}${years[1] ? ` – ${years[1]}` : p.dateOfDeath?.year ? ` – ${p.dateOfDeath.year}` : ' – present'}` : null
  const facts = [
    { label: 'Occupation', value: (p.primaryOccupations || []).join(', ') },
    { label: 'Years active', value: active },
    { label: 'Home town', value: p.homeTown },
    { label: 'Birthday', value: shortDate(p.dateOfBirth) },
    { label: 'Died', value: shortDate(p.dateOfDeath) },
    { label: 'Age', value: p.age ? String(p.age) : null },
    { label: 'Gender', value: p.gender },
    { label: 'Blood type', value: p.bloodType },
    { label: 'Language', value: p.languageV2 },
    { label: 'Favourites', value: p.favourites ? p.favourites.toLocaleString() : null },
    ...desc.facts.filter(f => !/^(age|gender|birthday|blood type|home ?town|occupation)$/i.test(f.label)).map(f => ({ label: f.label, value: f.value })),
  ]

  return (
    <div style={{ animation: 'fadeIn .45s ease', minWidth: 0 }}>
      <BackButton onBack={onBack} />

      <div className="alf-x-profile" style={{ marginBottom: 52 }}>
        <div className="alf-x-profile-img">
          {p.image?.large ? <img src={p.image.large} alt={p.name?.full || 'Person'} /> : <ImageFallback size={44} />}
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 22, minWidth: 0 }}>
          <NamesBlock name={p.name?.full} native={p.name?.native} alternative={p.name?.alternative || []} />
          <Facts rows={facts} />
        </div>
      </div>

      {desc.body.length > 0 && (
        <section className="alf-section" style={{ marginBottom: 52 }}>
          <SectionHead title="About" rune="ᛊ" />
          <Panel><Description tokens={desc.body} length={descLength} /></Panel>
        </section>
      )}

      {(voiced.items.length > 0 || voiced.hasNext) && (
        <section className="alf-section" style={{ marginBottom: 52 }} aria-labelledby="alf-pp-voiced">
          <SectionHead id="alf-pp-voiced" title="Characters voiced" rune="ᚨ" count={voiced.items.length} />
          <div className="alf-x-grid">
            {voiced.items.map(it => <VoicedTile key={`${it.character.id}-${it.media.id}`} item={it} />)}
          </div>
          {voiced.failed && <InlineError message="Couldn’t load more characters." onRetry={() => moreVoiced(i => `${i.character.id}-${i.media.id}`)} style={{ marginTop: 18 }} />}
          {voiced.hasNext && !voiced.failed && <MoreButton onClick={() => moreVoiced(i => `${i.character.id}-${i.media.id}`)} loading={voiced.loading} />}
        </section>
      )}

      {(roles.items.length > 0 || roles.hasNext || !voiced.items.length) && (
      <section className="alf-section" style={{ marginBottom: 40 }} aria-labelledby="alf-pp-roles">
        <SectionHead id="alf-pp-roles" title="Anime staff roles" rune="ᚾ" count={roles.items.length} />
        {roles.items.length ? (
          <div className="alf-x-grid">
            {roles.items.map(({ media, roles: rs }) => (
              <MediaTile key={media.id} media={media} width="100%" sub={rs.join(', ') || undefined} />
            ))}
          </div>
        ) : <EmptyLine>No anime roles are listed.</EmptyLine>}
        {roles.failed && <InlineError message="Couldn’t load more roles." onRetry={() => moreRoles(i => i.media.id)} style={{ marginTop: 18 }} />}
        {roles.hasNext && !roles.failed && <MoreButton onClick={() => moreRoles(i => i.media.id)} loading={roles.loading} />}
      </section>
      )}

      <div aria-hidden="true" style={{ display: 'flex', justifyContent: 'center', opacity: 0.4 }}>
        <ElvenStar size={22} color={C.gold} strokeWidth={1.2} />
      </div>
    </div>
  )
}
