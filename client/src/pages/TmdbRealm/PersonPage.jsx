// An actor's or director's page (?page=Person&id=<TMDB person id>): photo
// and more photos, the facts, a biography, the titles they're known for and
// their whole filmography, split into series and films, with the role they
// played and your status for anything in your list. Credits aren't limited to
// the realm (an actor may also have worked abroad); adult titles are dropped.
import { useEffect, useMemo, useState } from 'react'
import { useIsCompact } from '../../hooks/useMediaQuery'
import { usePageTitle } from '../../hooks/usePageTitle'
import { withCache } from '../../utils/apiCache'
import { plainText } from '../../utils/preview'
import { tmdbPosterProps } from '../../utils/display'
import { KnotRule, RuneStone } from './ornaments'
import InfoLink from './InfoLink'
import { itemTitle, itemDate, tmdbImg } from './entryShared'
import { useMyList } from './myListStore'
import { Rail, RailHeader, PosterCard, Notice } from './MidRail'
import { tmdbGet, ageFrom, formatDay, HOUR } from './tmdb'
import { useRealm } from './realmContext'
import { FONT } from './fonts'

const isValidId = id => /^\d+$/.test(String(id ?? '')) && Number(id) > 0

const fetchPerson = id =>
  withCache(`tmdb:person:${id}`, HOUR, async () => {
    const d = await tmdbGet(`person/${id}`, { append_to_response: 'combined_credits,images' })
    if (!d?.id) throw new Error(`Failed to load person/${id}`)
    return d
  })

// Talk shows, news and reality TV crowd an actor's most popular credits;
// they still appear in the filmography, just not under "Known for".
const NOT_KNOWN_FOR = new Set([10767, 10763, 10764])

// One row per title: roles from cast and crew merged ("Lee Jun-ho · Director")
function buildCredits(person) {
  const cc = person?.combined_credits || {}
  const byKey = new Map()
  const add = (c, role) => {
    if (!c || c.adult || c.id == null) return
    const kind = c.media_type === 'movie' ? 'movie' : c.media_type === 'tv' ? 'tv' : null
    if (!kind) return
    const key = `${kind}:${c.id}`
    let row = byKey.get(key)
    if (!row) {
      row = { key, kind, item: c, roles: [], episodes: 0 }
      byKey.set(key, row)
    }
    if (role && !row.roles.includes(role)) row.roles.push(role)
    if (c.episode_count) row.episodes = Math.max(row.episodes, c.episode_count)
  }
  for (const c of cc.cast || []) add(c, c.character?.trim() ? `as ${c.character.trim()}` : '')
  for (const c of cc.crew || []) add(c, c.job || c.department || '', false)
  return [...byKey.values()]
}

const yearOf = row => itemDate(row.item).slice(0, 4)
// Newest first; undated (usually upcoming) titles at the top
const byYearDesc = (a, b) => {
  const da = itemDate(a.item), db = itemDate(b.item)
  if (!da && db) return -1
  if (da && !db) return 1
  return db.localeCompare(da) || (b.item.popularity || 0) - (a.item.popularity || 0)
}

const FILMO_STEP = 30

// The buttons under a failed load
const goldBtn = C => ({
  fontFamily: FONT.display, fontSize: 'max(11px, var(--fs-min))', fontWeight: 700, letterSpacing: 'min(0.22em, var(--ls-max))', color: C.bg,
  background: `linear-gradient(135deg, ${C.gold}, ${C.goldEnd})`, border: 'none', borderRadius: 999, padding: '0 24px', minHeight: 44, cursor: 'pointer',
})
const ghostBtn = C => ({
  fontFamily: FONT.display, fontSize: 'max(11px, var(--fs-min))', fontWeight: 600, letterSpacing: 'min(0.22em, var(--ls-max))', color: C.gold,
  background: `rgba(${C.rgb.panel},0.6)`, border: `1px solid ${C.borderGold}`, borderRadius: 999, padding: '0 22px', minHeight: 44, cursor: 'pointer',
})

export default function PersonPage({ personId, onBack }) {
  const { C, Filigree, Emblem, name, words } = useRealm()
  const { segGroup, segStyle, tinyLabel } = useRealm().styles
  const validId = isValidId(personId)
  const isCompact = useIsCompact()
  const myList = useMyList()
  const [state, setState] = useState({ status: validId ? 'loading' : 'error', data: null })
  const [attempt, setAttempt] = useState(0)
  const [photo, setPhoto] = useState(0)
  const [bioOpen, setBioOpen] = useState(false)
  const [tab, setTab] = useState(null)
  const [limit, setLimit] = useState(FILMO_STEP)

  const data = state.data
  usePageTitle(data?.name ? `${data.name} · ${name}` : `Person · ${name}`)

  useEffect(() => {
    if (!validId) return undefined
    let live = true
    fetchPerson(personId)
      .then(d => { if (live) setState({ status: 'ready', data: d }) })
      .catch(err => {
        if (!live) return
        console.error('Person load error:', err)
        setState({ status: /HTTP 404/.test(err.message) ? 'missing' : 'error', data: null })
      })
    return () => { live = false }
  }, [personId, validId, attempt])

  const credits = useMemo(() => (data ? buildCredits(data) : []), [data])
  const series = useMemo(() => credits.filter(r => r.kind === 'tv').sort(byYearDesc), [credits])
  const films = useMemo(() => credits.filter(r => r.kind === 'movie').sort(byYearDesc), [credits])
  const knownFor = useMemo(() => (
    credits
      .filter(r => r.item.poster_path && !(r.item.genre_ids || []).some(g => NOT_KNOWN_FOR.has(g)))
      .sort((a, b) => (b.item.vote_count || 0) * 0.2 + (b.item.popularity || 0) - ((a.item.vote_count || 0) * 0.2 + (a.item.popularity || 0)))
      .slice(0, 14)
  ), [credits])

  const retry = () => { setState({ status: 'loading', data: null }); setAttempt(a => a + 1) }

  if (state.status === 'loading') return <PersonSkeleton isCompact={isCompact} />
  if (state.status !== 'ready' || !data) {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 16, padding: '56px 16px', textAlign: 'center' }}>
        <Emblem size={44} color={C.textDim} strokeWidth={1} />
        <div role="alert" style={{ color: C.textMuted, fontFamily: FONT.story, fontStyle: 'italic', fontSize: 19 }}>
          {state.status === 'missing' || !validId ? `No one by that name walks ${name}.` : 'Couldn’t reach TMDB to load this person.'}
        </div>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', justifyContent: 'center' }}>
          {validId && state.status === 'error' && <button type="button" onClick={retry} style={goldBtn(C)}>RETRY</button>}
          {onBack && <button type="button" onClick={onBack} style={ghostBtn(C)}>← BACK</button>}
        </div>
      </div>
    )
  }

  const photos = (data.images?.profiles || []).filter(p => p.file_path)
  const mainPhoto = photos[photo]?.file_path || data.profile_path
  const age = ageFrom(data.birthday, data.deathday)
  const bio = plainText(data.biography || '')
  const longBio = bio.length > 640
  const aka = (data.also_known_as || []).filter(n => n && n !== data.name).slice(0, 3)
  const activeTab = tab || (series.length >= films.length ? 'tv' : 'movie')
  const rows = activeTab === 'tv' ? series : films
  const facts = [
    data.known_for_department && { label: 'Known for', value: data.known_for_department },
    data.birthday && { label: 'Born', value: `${formatDay(data.birthday)}${!data.deathday && age != null ? ` (age ${age})` : ''}` },
    data.deathday && { label: 'Died', value: `${formatDay(data.deathday)}${age != null ? ` (aged ${age})` : ''}` },
    data.place_of_birth && { label: 'Place of birth', value: data.place_of_birth },
    { label: 'Credits', value: `${series.length} series · ${films.length} ${films.length === 1 ? words.film.toLowerCase() : words.films}` },
  ].filter(Boolean)

  const section = { marginBottom: isCompact ? 40 : 56 }

  return (
    <div style={{ animation: 'fadeIn .45s ease', minWidth: 0 }}>
      {onBack && (
        <div style={{ marginBottom: 22 }}>
          <button type="button" onClick={onBack} className="mid-pill-link" style={{ ...ghostBtn(C), color: C.textMuted, minHeight: isCompact ? 44 : 38, display: 'inline-flex', alignItems: 'center', gap: 8 }}>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M15 5l-7 7 7 7" /></svg>
            BACK
          </button>
        </div>
      )}

      {/* Hero: photo, name, facts */}
      <section aria-labelledby="mid-person-name" style={{
        position: 'relative', borderRadius: isCompact ? 18 : 24, overflow: 'hidden', marginBottom: isCompact ? 36 : 52,
        border: `1px solid ${C.borderGold}`, background: `linear-gradient(135deg, rgba(${C.rgb.raised},0.85), rgba(${C.rgb.glass},0.9))`,
        boxShadow: '0 30px 80px rgba(0,0,0,0.45)',
      }}>
        <div aria-hidden="true" style={{ position: 'absolute', inset: 0, background: `radial-gradient(60% 70% at 10% 0%, ${C.primary}22, transparent 60%), radial-gradient(50% 60% at 100% 100%, ${C.aurora}18, transparent 60%)` }} />
        <Filigree color={C.gold} size={16} opacity={0.6} inset={12} />
        <div style={{
          position: 'relative', display: 'flex', flexDirection: isCompact ? 'column' : 'row', gap: isCompact ? 20 : 44,
          alignItems: isCompact ? 'center' : 'flex-start', padding: isCompact ? '26px 18px' : '44px 48px',
        }}>
          <div style={{ flexShrink: 0, display: 'flex', flexDirection: 'column', gap: 10, alignItems: 'center', maxWidth: '100%' }}>
            <div style={{
              width: isCompact ? 180 : 230, aspectRatio: '2 / 3', maxWidth: '100%', borderRadius: 16, overflow: 'hidden',
              background: C.surface, border: `1px solid ${C.primary}66`, boxShadow: '0 22px 60px rgba(0,0,0,0.7)',
            }}>
              {mainPhoto
                ? <img src={tmdbImg(mainPhoto, isCompact ? 'w342' : 'w500')} alt={data.name} style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
                : <div style={{ width: '100%', height: '100%', display: 'grid', placeItems: 'center' }}><Emblem size={42} color={C.textDim} strokeWidth={1.1} /></div>}
            </div>
            {photos.length > 1 && (
              <div role="group" aria-label="More photos" className="hide-scroll" style={{ display: 'flex', gap: 6, overflowX: 'auto', maxWidth: isCompact ? 'min(100%, 320px)' : 230, padding: '3px 2px' }}>
                {photos.slice(0, 12).map((p, i) => (
                  <button
                    key={p.file_path}
                    type="button"
                    className="mid-tap"
                    onClick={() => setPhoto(i)}
                    aria-pressed={photo === i}
                    aria-label={`Photo ${i + 1} of ${Math.min(photos.length, 12)}`}
                    style={{
                      flexShrink: 0, width: 40, height: 56, padding: 0, borderRadius: 8, overflow: 'hidden', cursor: 'pointer',
                      border: `1px solid ${photo === i ? C.gold : 'rgba(255,255,255,0.1)'}`, background: C.surface,
                      opacity: photo === i ? 1 : 0.7,
                    }}
                  >
                    <img src={tmdbImg(p.file_path, 'w185')} alt="" loading="lazy" style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
                  </button>
                ))}
              </div>
            )}
          </div>

          <div style={{ flex: 1, minWidth: 0, width: isCompact ? '100%' : 'auto', display: 'flex', flexDirection: 'column', gap: 18, textAlign: isCompact ? 'center' : 'left' }}>
            <div>
              <h2 id="mid-person-name" style={{ fontFamily: FONT.display, fontSize: 'clamp(26px, 3.4vw, 44px)', fontWeight: 700, letterSpacing: '0.04em', color: C.text, margin: 0, lineHeight: 1.12, overflowWrap: 'anywhere' }}>
                {data.name}
              </h2>
              {aka.length > 0 && (
                <div style={{ marginTop: 8, fontFamily: FONT.story, fontStyle: 'italic', fontSize: 18, color: C.textMuted, overflowWrap: 'anywhere' }}>{aka.join(' · ')}</div>
              )}
            </div>
            <dl style={{ display: 'grid', gridTemplateColumns: `repeat(auto-fill, minmax(${isCompact ? 140 : 170}px, 1fr))`, gap: 10, margin: 0 }}>
              {facts.map(f => (
                <div key={f.label} style={{ padding: '12px 14px', borderRadius: 12, background: `rgba(${C.rgb.panel},0.6)`, border: '1px solid rgba(255,255,255,0.07)', minWidth: 0, textAlign: 'left' }}>
                  <dt style={{ ...tinyLabel, marginBottom: 5 }}>{f.label}</dt>
                  <dd style={{ margin: 0, fontSize: 14, color: C.text, fontWeight: 600, overflowWrap: 'anywhere' }}>{f.value}</dd>
                </div>
              ))}
            </dl>
            {bio && (
              <div style={{ textAlign: 'left' }}>
                <div style={{ ...tinyLabel, marginBottom: 8 }}>Biography</div>
                <p id="mid-person-bio" style={{
                  margin: 0, fontSize: 15, lineHeight: 1.8, color: C.textMuted, maxWidth: '76ch', whiteSpace: 'pre-line', overflowWrap: 'anywhere',
                  ...(longBio && !bioOpen ? { display: '-webkit-box', WebkitLineClamp: 6, WebkitBoxOrient: 'vertical', overflow: 'hidden' } : {}),
                }}>{bio}</p>
                {longBio && (
                  <button type="button" className="mid-tap" onClick={() => setBioOpen(o => !o)} aria-expanded={bioOpen} aria-controls="mid-person-bio"
                    style={{ marginTop: 8, fontFamily: FONT.display, fontSize: 'max(10.5px, var(--fs-min))', fontWeight: 600, letterSpacing: 'min(0.2em, var(--ls-max))', color: C.gold, background: 'none', border: 'none', cursor: 'pointer', padding: '6px 0' }}>
                    {bioOpen ? 'SHOW LESS' : 'READ MORE'}
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Known for */}
      {knownFor.length > 0 && (
        <section style={section} aria-labelledby="mid-person-known">
          <RailHeader id="mid-person-known" title="Known for" rune="ᛊ" isCompact={isCompact} />
          <Rail bleed isCompact={isCompact} label={`${data.name} is known for`}>
            {knownFor.map(r => (
              <PosterCard
                key={r.key} item={r.item} kind={r.kind} isCompact={isCompact} showType={false}
                sub={[yearOf(r), r.kind === 'movie' ? words.film : 'Series', r.roles[0]].filter(Boolean).join(' · ')}
              />
            ))}
          </Rail>
        </section>
      )}

      {/* Filmography */}
      <section style={section} aria-labelledby="mid-person-filmo">
        <RailHeader
          id="mid-person-filmo" title="Filmography" rune="ᚱ" isCompact={isCompact}
          action={(
            <div role="group" aria-label={`Series or ${words.films}`} style={segGroup}>
              {[['tv', 'Series', series.length], ['movie', words.Films, films.length]].map(([k, label, n]) => (
                <button key={k} type="button" className="mid-tap" aria-pressed={activeTab === k} onClick={() => { setTab(k); setLimit(FILMO_STEP) }} style={segStyle(activeTab === k)}>
                  {label} <span style={{ opacity: 0.7 }}>{n}</span>
                </button>
              ))}
            </div>
          )}
        />
        {rows.length === 0 ? (
          <Notice tone="info" text={`No ${activeTab === 'tv' ? 'series' : words.films} on record.`} />
        ) : (
          <>
            <ol style={{ listStyle: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: 6 }}>
              {rows.slice(0, limit).map(r => {
                const entry = myList.find(r.kind, r.item.id)
                return <CreditRow key={r.key} row={r} entry={entry} isCompact={isCompact} />
              })}
            </ol>
            {rows.length > FILMO_STEP && (
              <div style={{ display: 'flex', justifyContent: 'center', marginTop: 18 }}>
                <button type="button" onClick={() => setLimit(l => (l >= rows.length ? FILMO_STEP : rows.length))} aria-expanded={limit >= rows.length} style={{ ...ghostBtn(C), color: C.primary, borderColor: `${C.primary}55`, background: C.primarySoft }}>
                  {limit >= rows.length ? 'SHOW LESS' : `SHOW ALL ${rows.length}`}
                </button>
              </div>
            )}
          </>
        )}
      </section>
    </div>
  )
}

function CreditRow({ row, entry, isCompact }) {
  const { C, STATUS_COLOR, Emblem, STATUS_CONFIG } = useRealm()
  const { item, kind } = row
  const year = yearOf(row)
  const title = itemTitle(item)
  const cfg = entry ? STATUS_CONFIG[entry.status] : null
  const role = row.roles.filter(Boolean).slice(0, 2).join(' · ')
  return (
    <li>
      <InfoLink
        id={item.id}
        kind={kind}
        className="mid-hover-row"
        aria-label={`${title}${year ? `, ${year}` : ''}${role ? `, ${role}` : ''}${entry ? `, in your list: ${entry.status}` : ''}`}
        style={{
          display: 'grid', gridTemplateColumns: `${isCompact ? 40 : 52}px 44px minmax(0, 1fr) auto`, alignItems: 'center', gap: isCompact ? 10 : 14,
          padding: '8px 12px', borderRadius: 12, background: `rgba(${C.rgb.panel},0.5)`, border: '1px solid rgba(255,255,255,0.05)',
        }}
      >
        <span style={{ fontFamily: FONT.display, fontSize: 13, color: year ? C.gold : C.textDim, textAlign: 'center' }}>{year || 'TBA'}</span>
        <span style={{ width: 44, height: 64, borderRadius: 7, overflow: 'hidden', background: C.surface, border: '1px solid rgba(255,255,255,0.08)' }}>
          {item.poster_path
            ? <img {...tmdbPosterProps(item.poster_path, '44px')} alt="" loading="lazy" decoding="async" style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
            : <span style={{ display: 'grid', placeItems: 'center', width: '100%', height: '100%' }}><Emblem size={16} color={C.textDim} strokeWidth={1.2} /></span>}
        </span>
        <span style={{ minWidth: 0, display: 'flex', flexDirection: 'column', gap: 3 }}>
          <span style={{ fontSize: 14, fontWeight: 600, color: C.text, lineHeight: 1.3, overflowWrap: 'anywhere' }}>{title}</span>
          {(role || row.episodes > 0) && (
            <span style={{ fontSize: 13.5, color: C.textMuted, fontFamily: FONT.story, fontStyle: 'italic', overflowWrap: 'anywhere' }}>
              {role}{role && row.episodes > 0 ? ' · ' : ''}{row.episodes > 0 ? `${row.episodes} ep${row.episodes === 1 ? '' : 's'}` : ''}
            </span>
          )}
        </span>
        {cfg ? (
          <span title={`In your list: ${entry.status}`} style={{
            display: 'inline-flex', alignItems: 'center', gap: 5, padding: '3px 9px', borderRadius: 999, whiteSpace: 'nowrap',
            fontFamily: FONT.display, fontSize: 'max(9.5px, var(--fs-badge))', fontWeight: 600, letterSpacing: '0.1em',
            color: STATUS_COLOR[entry.status] || C.gold, border: `1px solid ${(STATUS_COLOR[entry.status] || C.gold)}66`, background: C.veil,
          }}>
            <span aria-hidden="true" style={{ fontSize: 12 }}>{cfg.rune}</span>
            {!isCompact && entry.status}
          </span>
        ) : <span />}
      </InfoLink>
    </li>
  )
}

function PersonSkeleton({ isCompact }) {
  const { C } = useRealm()
  const { shimmerBg } = useRealm().styles
  return (
    <div role="status" aria-label="Loading person" style={{ display: 'flex', flexDirection: isCompact ? 'column' : 'row', gap: 32, alignItems: isCompact ? 'center' : 'flex-start' }}>
      <div style={{ width: isCompact ? 180 : 230, aspectRatio: '2 / 3', borderRadius: 16, ...shimmerBg }} />
      <div style={{ flex: 1, width: '100%', display: 'flex', flexDirection: 'column', gap: 14 }}>
        <div style={{ height: 40, width: '60%', borderRadius: 8, ...shimmerBg }} />
        <div style={{ height: 70, width: '100%', borderRadius: 12, ...shimmerBg }} />
        <div style={{ height: 120, width: '100%', borderRadius: 12, ...shimmerBg }} />
        <RuneStone rune="ᛈ" color={C.textDim} size={26} />
        <KnotRule color={C.gold} style={{ opacity: 0.3 }} />
      </div>
    </div>
  )
}
